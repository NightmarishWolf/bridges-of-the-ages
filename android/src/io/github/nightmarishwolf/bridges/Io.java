package io.github.nightmarishwolf.bridges;

import java.io.*;
import java.security.*;

final class Io {
  static byte[] read(InputStream in) throws IOException {
    try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0;) o.write(b, 0, n); return o.toByteArray(); } finally { in.close(); }
  }
  static void write(File f, byte[] b) throws IOException {
    FileOutputStream o = new FileOutputStream(f); try { o.write(b); o.flush(); o.getFD().sync(); } finally { o.close(); }
  }
  /** The name git gives a file with this content. */
  static String sha(byte[] b) {
    try {
      MessageDigest d = MessageDigest.getInstance("SHA-1"); d.update(("blob " + b.length + "\0").getBytes("US-ASCII")); d.update(b);
      StringBuilder s = new StringBuilder(); for (byte x : d.digest()) s.append(String.format("%02x", x)); return s.toString();
    } catch (Exception e) { throw new RuntimeException(e); }
  }
}
