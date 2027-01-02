# 속보 알림을 실제 안드로이드에서 눌러 본다
P=io.github.dongbacterium.kbias; mkdir -p out; cp -r dist srv; L=out/log.txt; : > $L
adb() { timeout 40 "$(command -v adb)" "$@"; }; adb() { timeout 40 $ANDROID_HOME/platform-tools/adb "$@"; }
say() { echo "$*" | tee -a $L; }
shot() { adb exec-out screencap -p > out/$1.png; }
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; sleep 2; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml > out/$1.xml; }
# 글자나 설명이 맞는 것의 가운데를 누른다
tap() { python3 - "$1" "$2" <<'P' > /tmp/xy
import re,sys
x=open('out/'+sys.argv[1]+'.xml',encoding='utf8').read()
for n in re.findall(r'<node [^>]*>',x):
    if re.search(sys.argv[2],n):
        a,b,c,d=map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups()); print((a+c)//2,(b+d)//2); break
P
  if [ -s /tmp/xy ]; then say "누름 $2: $(cat /tmp/xy)"; adb shell input tap $(cat /tmp/xy); else say "못 찾음 $2"; fi; }
curl -s https://dongbacterium.github.io/k-bias/data/feed.json > srv/data.json; mkdir -p srv/data; python3 - <<'P'
import json; f=json.load(open('srv/data.json')); x=max(f['issues'],key=lambda x:x['n']); open('/tmp/id','w').write(x['id'])
P
ID=$(cat /tmp/id); python3 -m http.server 8099 -d srv > out/http.txt 2>&1 < /dev/null & W=$!
texts() { say "$1: $(grep -o 'text="[^"]\{3,70\}"' out/$1.xml | head -${2:-9} | tr '\n' ' ')"; }
adb install -r app/android/app/build/outputs/apk/release/app-release.apk | tee -a $L
adb shell cmd uimode night $1; adb logcat -c; adb shell dumpsys package com.android.webview | grep versionName | head -1 | tee -a $L
# 1. 앱이 꺼진 상태에서 공유로 열기
adb shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '국민의힘 \"민주당, 민생 외면한 폭주\"' -n $P/.MainActivity" | tee -a $L; sleep 1; shot s0; sleep 30; shot s1; dump s1; texts s1 14
adb shell input keyevent BACK; sleep 4; shot s2; dump s2; texts s2
# 2. 켜진 상태에서 공유로 열기
adb shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '대통령실 새해 첫 일정은 현충원 참배' -n $P/.MainActivity" >/dev/null; sleep 12; shot s3; dump s3; texts s3 14
# 3. 앱이 꺼진 상태에서 알림으로 열기
adb shell am force-stop $P; sleep 1; adb shell am start -a android.intent.action.VIEW --es path /issue/$ID -n $P/.MainActivity | tee -a $L; sleep 15; shot s4; dump s4; texts s4; adb shell input keyevent BACK; sleep 4; shot s5; dump s5; texts s5
# 4. 인터넷 없이 열고, 다시 이어지면 저절로 열리는지
adb shell am force-stop $P; adb shell svc wifi disable; adb shell svc data disable; sleep 5; adb shell am start -n $P/.MainActivity >/dev/null; sleep 8; shot s6; dump s6; texts s6
adb shell svc wifi enable; adb shell svc data enable; sleep 30; shot s7; dump s7; texts s7
# 5. 큰 글자, 가로 화면
adb shell settings put system font_scale 1.3; sleep 6; shot s8; adb shell settings put system font_scale 1.0; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 6; shot s9
adb logcat -d | grep -E "FATAL|E AndroidRuntime|Capacitor.*rror|chromium.*CONSOLE" | tail -30 > out/logcat.txt; kill $W; exit 0
