package io.github.nightmarishwolf.bridges;

import java.io.*;
import java.nio.charset.StandardCharsets;

/** The player's progress as files of the app's own, so no browser can clear it. The save before the last one is kept too. */
final class Saves {
  private final File now, old, tmp;
  Saves(File dir) { dir.mkdirs(); now = new File(dir, "progress.json"); old = new File(dir, "progress-old.json"); tmp = new File(dir, "progress.tmp"); }

  /** n: 0 for the last save, 1 for the one before. Empty if there is none. */
  synchronized String load(int n) {
    File f = n == 0 ? now : old;
    try { return f.exists() ? new String(Io.read(new FileInputStream(f)), StandardCharsets.UTF_8) : ""; } catch (IOException e) { return ""; }
  }

  /** The new save is wholly on disk before it takes the place of the last one, so a dead battery cannot leave half a file. */
  synchronized boolean save(String text) {
    try {
      Io.write(tmp, text.getBytes(StandardCharsets.UTF_8));
      if (now.exists() && now.length() > 0) now.renameTo(old);
      return tmp.renameTo(now);
    } catch (IOException e) { return false; }
  }
}
