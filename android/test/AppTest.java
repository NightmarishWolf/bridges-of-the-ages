package io.github.nightmarishwolf.bridges;

import java.io.*;
import java.nio.file.*;
import java.util.*;

/** The app's saving and updating, without a phone. Run with android/test.sh */
public class AppTest {
  static int bad = 0; static void ok(String what, boolean v) { System.out.println((v ? "ok   " : "FAIL ") + what); if (!v) bad++; }
  static final Map<String, String> app = new TreeMap<>(), repo = new TreeMap<>(); static final List<String> asked = new ArrayList<>(); static String head = "", spoil = ""; static boolean rawGone;
  static InputStream in(String s) throws IOException { if (s == null) throw new FileNotFoundException(); return new ByteArrayInputStream(s.getBytes("UTF-8")); }
  static String sha(String s) throws IOException { return Io.sha(s.getBytes("UTF-8")); }
  static Game game(File d, String build) throws IOException { return new Game(p -> in(app.get(p)), d, build); }
  static InputStream web(String u) throws IOException {
    asked.add(u); if (u.contains("/git/blobs/")) { for (String v : repo.values()) if (u.endsWith(sha(v))) return in(spoil.equals("blob") ? "junk" : v); return in(null); }
    if (u.endsWith("/commits/main")) return in("{\"sha\":\"" + head + "\"}");
    if (u.contains("/git/trees/" + head)) { StringBuilder s = new StringBuilder("{\"truncated\":false,\"tree\":[{\"type\":\"tree\",\"path\":\"js\",\"sha\":\"x\"}"); for (Map.Entry<String, String> e : repo.entrySet()) s.append(",{\"type\":\"blob\",\"path\":\"" + e.getKey() + "\",\"sha\":\"" + sha(e.getValue()) + "\"}"); return in(s + "]}"); }
    if (u.contains("/main/")) return in(rawGone ? null : spoil.equals("blob") ? "junk" : repo.get(u.substring(u.indexOf("/main/") + 6)));
    String p = u.substring(u.indexOf(head) + 41); return in(p.equals(spoil) ? "junk" : repo.get(p));
  }
  static String read(Game g, String p) throws IOException { InputStream i = g.open(p); return i == null ? null : new String(Io.read(i), "UTF-8"); }
  static void commit(char c) { head = String.join("", Collections.nCopies(40, "" + c)); asked.clear(); }

  public static void main(String[] a) throws Exception {
    File d = Files.createTempDirectory("app").toFile();
    Saves s = new Saves(new File(d, "p")); ok("no save yet", s.load(0).isEmpty() && s.load(1).isEmpty());
    ok("saves", s.save("één") && s.save("two") && s.load(0).equals("two") && s.load(1).equals("één") && new Saves(new File(d, "p")).load(0).equals("two"));

    ok("names files like git", sha("hello\n").equals("ce013625030ba8dba906f756967f9e9ca394464a"));
    for (String[] f : new String[][] {{"index.html", "page"}, {"js/main.js", "one"}, {"js/old.js", "old"}, {"audio/map.mp3", "tune"}}) app.put(f[0], f[1]);
    StringBuilder l = new StringBuilder(); for (Map.Entry<String, String> e : app.entrySet()) l.append(sha(e.getValue()) + " " + e.getKey() + "\n"); app.put("files.txt", l.toString()); app.remove("audio/map.mp3");
    File g = new File(d, "g"); Game one = game(g, "b1"); ok("starts with the packed files", read(one, "js/main.js").equals("one") && read(one, "js/none.js") == null);
    repo.put("audio/map.mp3", "tune"); ok("music is not there at first", one.open("audio/map.mp3") == null); spoil = "blob"; boolean no = false; try { one.fetchMusic("audio/map.mp3", AppTest::web); } catch (IOException e) { no = true; } spoil = ""; ok("refuses a damaged track", no && one.open("audio/map.mp3") == null);
    one.fetchAllMusic(AppTest::web); int n = asked.size(); one.fetchAllMusic(AppTest::web); ok("fetches music once", read(one, "audio/map.mp3").equals("tune") && asked.size() == n && one.open("js/main.js") != null);
    rawGone = true; File other = new File(d, "h"); Game alone = game(other, "b1"); alone.fetchAllMusic(AppTest::web); ok("or by its content when the file is gone", read(alone, "audio/map.mp3").equals("tune")); rawGone = false;
    repo.putAll(app); repo.remove("files.txt"); repo.remove("js/old.js"); repo.put("js/main.js", "two"); repo.put("js/new.js", "new"); repo.put("README.md", "x"); repo.put("js/../../evil", "x"); repo.put("desktop/evil.js", "x"); repo.put("worlds/sky.js", "sky"); commit('a');
    ok("ignores a repository that does not know the app", !one.update(AppTest::web)); repo.put("android/AndroidManifest.xml", "m");
    spoil = "js/new.js"; boolean threw = false; try { one.update(AppTest::web); } catch (IOException e) { threw = true; } ok("refuses a damaged file", threw && read(game(g, "b1"), "js/main.js").equals("one")); spoil = ""; asked.clear();
    ok("fetches a new version", one.update(AppTest::web)); ok("only what changed and is missing", asked.size() == 4 && !asked.toString().contains("mp3") && !asked.toString().contains("evil")); ok("does not change while playing", read(one, "js/main.js").equals("one") && read(one, "js/old.js").equals("old"));
    Game two = game(g, "b1"); ok("uses it at the next start", read(two, "js/main.js").equals("two") && read(two, "js/new.js").equals("new") && read(two, "worlds/sky.js").equals("sky") && read(two, "audio/map.mp3").equals("tune") && read(two, "js/old.js") == null); two.ready();
    ok("nothing new, nothing done", !two.update(AppTest::web));
    repo.put("js/main.js", "broken"); commit('b'); two.update(AppTest::web); game(g, "b1"); game(g, "b1"); Game back = game(g, "b1"); ok("gives up a version that never starts", read(back, "js/main.js").equals("one") && !back.update(AppTest::web));
    repo.put("js/main.js", "three"); commit('c'); ok("and takes the next one", back.update(AppTest::web) && read(game(g, "b1"), "js/main.js").equals("three"));
    ok("a new app uses its own files", read(game(g, "b2"), "js/main.js").equals("one"));
    System.exit(bad > 0 ? 1 : 0);
  }
}
