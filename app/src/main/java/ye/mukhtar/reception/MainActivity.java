package ye.mukhtar.reception;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.RecognitionListener;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;
import java.nio.charset.StandardCharsets;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady;
    private SpeechRecognizer recognizer;
    private String activeListenToken, pendingPermissionToken;
    private String activeSpeechToken;
    private String pendingExport;
    private static final int MIC_PERMISSION=20, EXPORT=11;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        web.setFitsSystemWindows(true);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(false);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setAllowFileAccessFromFileURLs(false);
        web.getSettings().setAllowUniversalAccessFromFileURLs(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "MukhtarNative");
        tts = new TextToSpeech(this, status -> {
            if(status!=TextToSpeech.SUCCESS || tts==null) return;
            int result=tts.setLanguage(new Locale("ar","SA"));
            if(result<TextToSpeech.LANG_AVAILABLE)result=tts.setLanguage(new Locale("ar"));
            ttsReady=result>=TextToSpeech.LANG_AVAILABLE;
            if(ttsReady){
                if(tts.getVoices()!=null) {
                    for(Voice v:tts.getVoices()){
                        if("ar".equals(v.getLocale().getLanguage()) && !v.isNetworkConnectionRequired()){
                            tts.setVoice(v);break;
                        }
                    }
                }
                tts.setSpeechRate(0.9f);
            }
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                @Override public void onStart(String id){}
                @Override public void onDone(String id){runOnUiThread(()->completeSpeech(id,null));}
                @Override public void onError(String id){runOnUiThread(()->completeSpeech(id,"تعذر نطق النص العربي."));}
                @Override public void onError(String id,int code){onError(id);}
            });
        });
        web.loadUrl("file:///android_asset/index.html");
    }
    private void call(String method,String... args) {
        if(web==null)return;
        StringBuilder b=new StringBuilder("window.").append(method).append("(");
        for(int i=0;i<args.length;i++){if(i>0)b.append(",");b.append(JSONObject.quote(args[i]==null?"":args[i]));}
        b.append(")");
        web.evaluateJavascript(b.toString(),null);
    }
    private boolean validToken(String token) { return token!=null && token.matches("[0-9]{1,15}"); }
    private void completeSpeech(String token,String error){
        if(!token.equals(activeSpeechToken))return;
        activeSpeechToken=null;
        if(error==null)call("nativeSpeechDone",token);else call("nativeSpeechError",token,error);
    }
    private void stopSpeaking(){activeSpeechToken=null;if(tts!=null)tts.stop();}
    private void stopListening(){
        pendingPermissionToken=null;activeListenToken=null;
        if(recognizer!=null){SpeechRecognizer r=recognizer;recognizer=null;try{r.cancel();r.destroy();}catch(Exception ignored){}}
    }
    private void finishListening(String token,String result,String error){
        if(!token.equals(activeListenToken))return;
        stopListening();
        if(error!=null)call("nativeVoiceError",token,error);else call("nativeVoiceResult",token,result);
    }
    private void requestListen(String token){
        stopSpeaking();stopListening();
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            pendingPermissionToken=token;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MIC_PERMISSION);
            return;
        }
        startListening(token);
    }
    private void startListening(String token){
        if(!SpeechRecognizer.isRecognitionAvailable(this)){
            call("nativeVoiceError",token,"خدمة التعرف على الكلام غير متاحة. ثبّت خدمة التعرف على الصوت أو استخدم الكتابة.");return;
        }
        try{
            recognizer=SpeechRecognizer.createSpeechRecognizer(this);
            activeListenToken=token;
            recognizer.setRecognitionListener(new RecognitionListener(){
                public void onReadyForSpeech(Bundle b){}
                public void onBeginningOfSpeech(){}
                public void onRmsChanged(float rms){}
                public void onBufferReceived(byte[] buffer){}
                public void onEndOfSpeech(){}
                public void onPartialResults(Bundle b){}
                public void onEvent(int type,Bundle b){}
                public void onError(int code){
                    finishListening(token,null,code==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS?
                      "لم يتم منح إذن الميكروفون.":"لم يتم التعرف على الكلام. اضغط الميكروفون للمحاولة مرة أخرى.");
                }
                public void onResults(Bundle b){
                    ArrayList<String> matches=b==null?null:b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if(matches==null||matches.isEmpty())finishListening(token,null,"لم نلتقط إجابة واضحة. حاول مرة أخرى.");
                    else finishListening(token,matches.get(0),null);
                }
            });
            Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"ar-YE");
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
            recognizer.startListening(i);
        }catch(Exception e){
            stopListening();call("nativeVoiceError",token,"تعذر تشغيل خدمة التعرف على الصوت.");
        }
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==MIC_PERMISSION){
            String token=pendingPermissionToken;pendingPermissionToken=null;
            if(token==null)return;
            if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)startListening(token);
            else call("nativeVoiceError",token,"لم يتم السماح بالميكروفون. يمكنك استخدام الكتابة.");
        }
    }
    public class Bridge {
        @JavascriptInterface public void speak(String text,String token) {
            if(!validToken(token)||text==null||text.length()>5000)return;
            runOnUiThread(()->{
                stopListening();stopSpeaking();
                if(!ttsReady){call("nativeSpeechError",token,"الصوت العربي غير متاح. افتح إعدادات تحويل النص إلى كلام وثبّت صوت العربية.");return;}
                activeSpeechToken=token;
                if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,token)==TextToSpeech.ERROR)
                    completeSpeech(token,"تعذر تشغيل الصوت العربي.");
            });
        }
        @JavascriptInterface public void stopSpeak(){runOnUiThread(()->stopSpeaking());}
        @JavascriptInterface public void stopListen(){runOnUiThread(()->stopListening());}
        @JavascriptInterface public void listen(String token) {
            if(validToken(token))runOnUiThread(()->requestListen(token));
        }
        @JavascriptInterface public void exportRecord(String data) {
            runOnUiThread(()->{
                pendingExport=data;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,"mukhtar-intake.json");
                try {startActivityForResult(i,EXPORT);}
                catch(Exception e){pendingExport=null;call("nativeNotice","تعذر فتح نافذة حفظ الملف.");}
            });
        }
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req==EXPORT){
            if(result==RESULT_OK && data!=null && pendingExport!=null){
                try (OutputStream stream=getContentResolver().openOutputStream(data.getData(),"wt")){
                    if(stream==null)throw new Exception("No stream");
                    stream.write(pendingExport.getBytes(StandardCharsets.UTF_8));call("nativeNotice","تم حفظ ملف المراجعة في المكان الذي اخترته.");
                }catch(Exception e){call("nativeNotice","تعذر حفظ الملف.");}
            }
            pendingExport=null;
        }
    }
    @Override protected void onStop(){
        String listen=activeListenToken, speech=activeSpeechToken;
        stopListening();stopSpeaking();
        if(listen!=null)call("nativeVoiceError",listen,"تم إيقاف الميكروفون عند مغادرة الشاشة.");
        if(speech!=null)call("nativeSpeechError",speech,"تم إيقاف الصوت عند مغادرة الشاشة.");
        super.onStop();
    }
    @Override protected void onDestroy(){stopListening();stopSpeaking();if(tts!=null)tts.shutdown();if(web!=null){web.removeJavascriptInterface("MukhtarNative");web.destroy();web=null;}super.onDestroy();}
}
