#!/bin/bash
# Tests saving and updating in the app without a phone. Needs: apt install openjdk-21-jdk-headless libandroid-json-java
set -euo pipefail
cd "$(dirname "$0")"; json=/usr/share/java/com.android.json.jar; mkdir -p out/test; s=src/io/github/nightmarishwolf/bridges
javac -encoding UTF-8 -cp $json -d out/test $s/Io.java $s/Saves.java $s/Game.java test/AppTest.java
java -cp $json:out/test io.github.nightmarishwolf.bridges.AppTest
