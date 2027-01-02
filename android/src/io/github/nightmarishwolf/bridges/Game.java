package io.github.nightmarishwolf.bridges;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/**
 * The files of the game: the ones packed into the app, or newer ones fetched from the game's repository.
 * Music is not packed, to keep the app small to download: each track is fetched once and then stays on the phone.
 * A list says which version of each path to use, by git's own name for its content. Files the app already has are not fetched again.
 */
final class Game {
  interface Source { InputStream open(String path) throws IOException; }      // the app's own files, or the web
  static final String REPO = "nightmarishwolf/bridges-of-the-ages";
  private final Source app; private final File dir, list, trying, bad; private final String build;
  private final Map<String, String> packed; private Map<String, String> use; private String commit = "";

  /** build: changes with every new version of the app, whose files are then newer than anything fetched before. */
  Game(Source app, File dir, String build) throws IOException {
    this.app = app; this.dir = dir; this.build = build; dir.mkdirs();
    list = new File(dir, "list"); trying = new File(dir, "trying"); bad = new File(dir, "bad");
    packed = parse(utf(app.open("files.txt")).split("\n"), 0); use = packed;
    String[] l = text(list).split("\n");
    if (l.length < 3 || !l[0].equals(build)) { list.delete(); trying.delete(); return; }
    // A version that twice failed to reach its menu is given up, and the packed one is used until there is a newer one
    if (text(trying).length() >= 2) { Io.write(bad, l[1].getBytes("UTF-8")); list.delete(); trying.delete(); return; }
    Map<String, String> m = parse(l, 2);
    for (Map.Entry<String, String> e : m.entrySet()) if (!music(e.getKey()) && !e.getValue().equals(packed.get(e.getKey())) && !new File(dir, e.getValue()).exists()) { list.delete(); return; }
    use = m; commit = l[1]; Io.write(trying, (text(trying) + "x").getBytes("UTF-8"));
  }

  /** The game says its menu is up. Not synchronized: it must not wait for a download. */
  void ready() { trying.delete(); }

  /** Null if there is no such file. */
  InputStream open(String path) throws IOException {
    String sha = use.get(path); if (sha == null) return null;
    File f = new File(dir, sha); if (f.exists() || music(path)) return f.exists() ? new FileInputStream(f) : null;
    return app.open(path);
  }

  static boolean music(String path) { return path.startsWith("audio/"); }
  /** Fetches a track unless it is here already. Asked for by its content, so it is the right one whatever happened to the repository since. */
  void fetchMusic(String path, Source web) throws IOException {
    String sha = use.get(path); if (sha == null || !music(path)) return;
    synchronized (sha.intern()) {      // the game and the background may want the same track at once
      File f = new File(dir, sha); if (f.exists()) return;
      byte[] b = null; try { b = Io.read(web.open("https://raw.githubusercontent.com/" + REPO + "/main/" + path)); } catch (FileNotFoundException e) { /* gone from there since */ }
      if (b == null || !Io.sha(b).equals(sha)) b = Io.read(web.open("https://api.github.com/repos/" + REPO + "/git/blobs/" + sha)); if (!Io.sha(b).equals(sha)) throw new IOException("Damaged: " + path);
      File t = new File(dir, sha + ".part"); Io.write(t, b); if (!t.renameTo(f)) throw new IOException("Cannot keep " + path);
    }
  }
  void fetchAllMusic(Source web) throws IOException { for (String p : use.keySet()) fetchMusic(p, web); }

  static boolean wanted(String path) { return path.equals("index.html") || path.matches("(?!(android|desktop|logo|test|tools)/)\\w[\\w-]*(/\\w[\\w.-]*)+"); }

  /** Fetches what changed. True if there is a new version, which is used from the next start on. */
  synchronized boolean update(Source web) throws IOException, JSONException {
    String api = "https://api.github.com/repos/" + REPO, next = new JSONObject(utf(web.open(api + "/commits/main"))).getString("sha");
    if (!next.matches("[0-9a-f]{40}") || next.equals(commit) || next.equals(text(bad))) return false;
    String[] had = text(list).split("\n"); if (had.length > 1 && had[1].equals(next)) return false;      // fetched already, waiting for the next start
    JSONObject all = new JSONObject(utf(web.open(api + "/git/trees/" + next + "?recursive=1"))); if (all.optBoolean("truncated")) return false;
    JSONArray tree = all.getJSONArray("tree"); Map<String, String> m = new TreeMap<String, String>(); boolean knowsApp = false;
    for (int i = 0; i < tree.length(); i++) {
      JSONObject f = tree.getJSONObject(i); String p = f.getString("path"), sha = f.optString("sha"); if (!f.getString("type").equals("blob")) continue;
      if (p.equals("android/AndroidManifest.xml")) knowsApp = true;      // an older game would not save to the app's own files
      if (wanted(p) && sha.matches("[0-9a-f]{40}")) m.put(p, sha);
    }
    if (!knowsApp || !m.containsKey("index.html") || !m.containsKey("js/main.js") || m.equals(use)) return false;
    for (Map.Entry<String, String> e : m.entrySet()) {
      File f = new File(dir, e.getValue()); if (music(e.getKey()) || e.getValue().equals(packed.get(e.getKey())) || f.exists()) continue;
      byte[] b = Io.read(web.open("https://raw.githubusercontent.com/" + REPO + "/" + next + "/" + e.getKey()));
      if (!Io.sha(b).equals(e.getValue())) throw new IOException("Damaged: " + e.getKey());
      put(f, b);
    }
    StringBuilder s = new StringBuilder(build + "\n" + next); for (Map.Entry<String, String> e : m.entrySet()) s.append('\n').append(e.getValue()).append(' ').append(e.getKey());
    put(list, s.toString().getBytes("UTF-8")); trying.delete();
    // Files that neither this version nor the next one needs
    Set<String> keep = new HashSet<String>(m.values()); keep.addAll(use.values()); File[] files = dir.listFiles();
    if (files != null) for (File f : files) if (f.getName().matches("[0-9a-f]{40}") && !keep.contains(f.getName())) f.delete();
    return true;
  }

  private void put(File f, byte[] b) throws IOException { File t = new File(dir, "part"); Io.write(t, b); if (!t.renameTo(f)) throw new IOException("Cannot keep " + f); }
  private static Map<String, String> parse(String[] lines, int from) { Map<String, String> m = new TreeMap<String, String>(); for (int i = from; i < lines.length; i++) if (lines[i].length() > 41) m.put(lines[i].substring(41), lines[i].substring(0, 40)); return m; }
  private static String utf(InputStream in) throws IOException { return new String(Io.read(in), StandardCharsets.UTF_8); }
  private static String text(File f) { try { return f.exists() ? utf(new FileInputStream(f)) : ""; } catch (IOException e) { return ""; } }
}
