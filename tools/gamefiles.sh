#!/bin/bash
# The files the game needs to run, for the phone and computer apps. Game.java and desktop/game.cjs use the same rule for updates
cd "$(dirname "$0")/.." && git ls-files | grep -E '^index\.html$|/' | grep -vE '^(android|desktop|logo|test|tools)/|(^|/)\.'
