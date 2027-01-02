package io.github.nightmarishwolf.bridges;

import android.app.Activity;
import android.content.*;
import android.graphics.Insets;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;

/** Shows the game full screen. Every file comes from the phone itself; the web is only asked for a newer version. */
public class MainActivity extends Activity {
  // A name Android keeps for apps' own files: nothing on the web can answer to it
  private static final String HOST = "appassets.androidplatform.net";
  private static long lastCrash;
  private WebView web; private Game game; private Saves saves;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    saves = new Saves(new File(getFilesDir(), "progress"));
    try {
      game = new Game(new Game.Source() { public InputStream open(String path) throws IOException { return getAssets().open(path); } }, new File(getNoBackupFilesDir(), "game"), String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime));
    } catch (Exception e) { throw new RuntimeException(e); }

    web = new WebView(this); final FrameLayout box = new FrameLayout(this); box.setBackgroundColor(0xff000000); box.addView(web); setContentView(box);
    // Android draws apps under the camera hole and the keyboard: keep the game clear of both
    if (Build.VERSION.SDK_INT >= 30) box.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() { public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
      Insets i = in.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED;
    } });
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setSupportZoom(false); s.setTextZoom(100);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setBackgroundColor(0xffa9d3d4);
    web.addJavascriptInterface(new Bridge(), "BridgesApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }      // the game has no links to follow
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r); }
      // The part that draws ran out of memory or crashed. Progress is on disk, so start it again, unless that just happened
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        long now = SystemClock.elapsedRealtime(); boolean again = lastCrash > 0 && now - lastCrash < 30000; lastCrash = now;
        ((ViewGroup) v.getParent()).removeView(v); v.destroy(); web = null; say(again ? "The game ran out of memory. Close some other apps and open it again." : "The game had to restart. Your progress is saved.");
        if (again) finish(); else recreate(); return true;
      }
    });
    if (Build.VERSION.SDK_INT >= 36) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, new android.window.OnBackInvokedCallback() { public void onBackInvoked() { back(); } });
    web.loadUrl("https://" + HOST + "/index.html");
    if (state == null) update();
  }

  private WebResourceResponse serve(WebResourceRequest r) {
    String host = r.getUrl().getHost(), path = r.getUrl().getPath(); InputStream in = null;
    Map<String, String> h = new HashMap<String, String>(); h.put("Cache-Control", "no-store"); h.put("Access-Control-Allow-Origin", "https://" + HOST);
    try {
      if (HOST.equals(host) && path != null && path.length() > 1) { path = path.substring(1); if (Game.music(path)) game.fetchMusic(path, WEB); in = path.startsWith("fonts/") ? getAssets().open(path) : game.open(path); }
      else if ("fonts.googleapis.com".equals(host)) { path = "fonts/fonts.css"; in = getAssets().open(path); }
      if (in != null) {
        int code = 200; String range = r.getRequestHeaders().get("Range"); if (range == null) range = r.getRequestHeaders().get("range");
        if (range != null && range.matches("bytes=\\d+-\\d*")) {      // music asks for parts. WebView itself skips to the start of the part, so the stream must be the whole file
          int size = in.available(); String[] p = range.substring(6).split("-"); long from = Long.parseLong(p[0]), to = p.length > 1 ? Math.min(Long.parseLong(p[1]), size - 1) : size - 1;
          if (from < size) { code = 206; h.put("Accept-Ranges", "bytes"); h.put("Content-Range", "bytes " + from + "-" + to + "/" + size); }
        }
        return new WebResourceResponse(type(path), path.endsWith(".mp3") || path.endsWith(".woff2") ? null : "utf-8", code, code == 206 ? "Partial Content" : "OK", h, in);
      }
    } catch (IOException e) { /* no such file */ }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", h, new ByteArrayInputStream(new byte[0]));
  }
  private static String type(String p) { return p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".mp3") ? "audio/mpeg" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".json") ? "application/json" : p.endsWith(".png") ? "image/png" : p.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream"; }

  private static final Game.Source WEB = new Game.Source() { public InputStream open(String url) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "bridges-of-the-ages-app");
    if (url.contains("/git/blobs/")) c.setRequestProperty("Accept", "application/vnd.github.raw");      // the file itself, not a description of it
    if (c.getResponseCode() != 200) { c.disconnect(); if (c.getResponseCode() == 404) throw new FileNotFoundException(); throw new IOException("Answer"); } return c.getInputStream();
  } };
  private void update() {
    new Thread(new Runnable() { public void run() {
      try {
        game.fetchAllMusic(WEB);
        if (game.update(WEB)) say("New version of the game downloaded. It starts the next time you open the app.");
      } catch (Exception e) { /* offline, or GitHub is busy: play on, and ask again at the next start */ }
    } }).start();
  }
  private void say(final String text) { runOnUiThread(new Runnable() { public void run() { Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show(); } }); }

  /** What the game can ask of the app. */
  private final class Bridge {
    @JavascriptInterface public String load(int n) { return saves.load(n); }
    @JavascriptInterface public boolean save(String text) { return saves.save(text); }
    /** Which edition of the game this app is. It is part of the app, so an update of the game cannot change it. */
    @JavascriptInterface public String edition() { try { return new String(Io.read(getAssets().open("edition.txt")), "UTF-8").trim(); } catch (IOException e) { return "all"; } }
    @JavascriptInterface public void ready() { game.ready(); }
    @JavascriptInterface public void copy(final String text) { runOnUiThread(new Runnable() { public void run() { clip().setPrimaryClip(ClipData.newPlainText("Bridges of the Ages", text)); } }); }
    @JavascriptInterface public void paste() { runOnUiThread(new Runnable() { public void run() {
      ClipData c = clip().getPrimaryClip(); CharSequence t = c == null || c.getItemCount() == 0 ? "" : c.getItemAt(0).coerceToText(MainActivity.this);
      if (web != null) web.evaluateJavascript("window.pasted && pasted(" + org.json.JSONObject.quote(String.valueOf(t)) + ")", null);
    } }); }
  }
  private ClipboardManager clip() { return (ClipboardManager) getSystemService(CLIPBOARD_SERVICE); }

  @Override public void onBackPressed() { back(); }      // up to Android 15. Later ones ask the callback set in onCreate
  private void back() {
    if (web == null) { finish(); return; }
    web.evaluateJavascript("!!(window.goBack && goBack())", new ValueCallback<String>() { public void onReceiveValue(String went) { if (!"true".equals(went)) moveTaskToBack(true); } });
  }
  @Override public void onWindowFocusChanged(boolean on) {
    super.onWindowFocusChanged(on);
    if (on) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
  @Override protected void onDestroy() { if (web != null) { ((ViewGroup) web.getParent()).removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
