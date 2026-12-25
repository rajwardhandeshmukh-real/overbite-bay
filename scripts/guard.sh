#!/bin/bash
# Memory / disk guard for the Overbite Bay build.
#   guard.sh status            print the numbers
#   guard.sh check             print, and stop OUR processes if a limit is passed (exit 1)
#   guard.sh watch [seconds]   keep checking until stopped
#   guard.sh run -- cmd ...    check, run cmd, watch it every second while it runs
#   guard.sh register PID      mark a background process as ours
#   guard.sh stop-all          stop everything of ours
# "Ours" = registered pids (pid + start time must match), their descendants, and any
# process whose executable lives inside this folder (it was empty when work started).
# One exception: the finished game in release/, opened the normal way. That is somebody playing. It is neither counted
# as ours nor ever stopped; the limit for the whole Mac still sees it. A copy opened by a test carries --overbite-test.
# Nothing else is ever signalled.
ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
STATE="$ROOT/.guard"; mkdir -p "$STATE"
PIDS="$STATE/pids"; touch "$PIDS"
OWN_LIMIT_MB="${GUARD_OWN_MB:-$(cat "$STATE/own_limit_mb" 2>/dev/null || echo 3072)}"
USER_LIMIT_MB=3072
TOTAL_LIMIT_MB="${GUARD_TOTAL_MB:-7168}"
MIN_DISK_GB=6
PROJECT_LIMIT_MB=3072

start_of() { ps -o lstart= -p "$1" 2>/dev/null | tr -s ' ' '_' ; }

own_table() { # prints: pid rss_kb command
  local roots=""
  while IFS='|' read -r pid st; do
    [ -n "$pid" ] && [ -n "$st" ] && [ "$(start_of "$pid")" = "$st" ] && roots="$roots $pid"
  done < "$PIDS"
  roots="$roots $(ps -axo pid=,args= | grep -F -- "$ROOT/release/" | grep -F -- '--overbite-test' | awk '{printf "%s ", $1}')"
  ps -axo pid=,ppid=,rss=,comm= | ROOTDIR="$ROOT/" ROOTS="$roots" SELF="$$" awk '
    BEGIN{ n=split(ENVIRON["ROOTS"],r," "); for(i=1;i<=n;i++) own[r[i]]=1; dir=ENVIRON["ROOTDIR"] }
    { p=$1; pp[p]=$2; rss[p]=$3; c=$0; sub(/^ *[0-9]+ +[0-9]+ +[0-9]+ +/,"",c); cmd[p]=c; ids[++k]=p
      if (index(c,dir)==1 && index(c,dir "release/")!=1) own[p]=1 }
    END{ do { ch=0; for(i=1;i<=k;i++){ p=ids[i]; if(!(p in own) && (pp[p] in own)){ own[p]=1; ch=1 } } } while(ch)
      for(i=1;i<=k;i++){ p=ids[i]; if((p in own) && p!=ENVIRON["SELF"]) print p, rss[p], cmd[p] } }'
}
own_mb()   { own_table | awk '{s+=$2} END{printf "%d", s/1024}'; }
# The plain sum above counts shared pages once per process and pages that were already given back, so it runs a
# third too high for a browser engine. It can also be too low: it leaves out memory on the graphics chip and pages the
# Mac has compressed. This is the real cost, as Activity Monitor shows it, and it is asked on every look. A process it
# cannot measure counts with its plain size.
real_mb()  { local t; t=$(own_table); { echo "$t"; echo "--"; /usr/bin/footprint $(echo "$t" | awk '{print $1}') 2>/dev/null; } | awk '
    /^--$/{ second=1; next } !second{ plain[$1]=$2/1024; next }
    /\[[0-9]+\]:.*Footprint:/{ p=$0; sub(/\]:.*/,"",p); sub(/.*\[/,"",p); v=$0; sub(/.*Footprint: */,"",v); split(v,a," "); m=a[1]; if(a[2]=="KB") m/=1024; if(a[2]=="GB") m*=1024; if(p in plain) real[p]=m }
    END{ for(p in plain) s+=(p in real)?real[p]:plain[p]; printf "%d", s }'; }
total_mb() { vm_stat | awk '/page size of/{for(i=1;i<=NF;i++) if($i=="of") ps=$(i+1)}
  /^Pages active/{a=$3} /^Pages wired/{w=$4} /occupied by compressor/{c=$5}
  END{printf "%d", (a+w+c)*ps/1048576}'; }
disk_gb()  { df -g "$ROOT" | awk 'NR==2{print $4}'; }

peak() { # name value
  local f="$STATE/peak_$1"; local old; old=$(cat "$f" 2>/dev/null || echo 0)
  [ "$2" -gt "$old" ] && echo "$2" > "$f"; return 0; }

stop_ours() { # everything of ours except caffeinate unless "all"
  local list; list=$(own_table | { [ "$1" = all ] && cat || grep -v 'caffeinate$'; } | awk '{print $1}')
  [ -z "$list" ] && return
  kill -TERM $list 2>/dev/null; sleep 2
  for p in $list; do ps -p "$p" >/dev/null 2>&1 && kill -KILL "$p" 2>/dev/null; done
}

# My own cap is held against the real cost, the user's 3 GB against the plain sum, which is the stricter of the two.
report() { PLAIN=$(own_mb); OWN=$(real_mb); TOT=$(total_mb); DSK=$(disk_gb); peak own "$OWN"; peak total "$TOT"; }
line() { echo "[guard $(date +%H:%M:%S)] ours ${OWN}MB/${OWN_LIMIT_MB}MB (plain sum ${PLAIN}MB/${USER_LIMIT_MB}MB)  mac ${TOT}MB/${TOTAL_LIMIT_MB}MB  disk free ${DSK}GB"; }
enforce() {
  report
  if [ "$OWN" -gt "$OWN_LIMIT_MB" ] || [ "$PLAIN" -gt "$USER_LIMIT_MB" ] || [ "$TOT" -gt "$TOTAL_LIMIT_MB" ]; then
    line; echo "[guard] LIMIT PASSED - stopping our processes:"; own_table
    { line; echo STOPPED; own_table; } >> "$STATE/incidents.log"
    stop_ours; return 1
  fi
  if [ "$DSK" -lt "$MIN_DISK_GB" ]; then line; echo "[guard] under ${MIN_DISK_GB}GB free disk"; stop_ours; return 1; fi
  return 0
}
# Forget processes that ended long ago: asking about hundreds of them made every look take seconds.
prune() { local keep=""; while IFS='|' read -r pid st; do [ -n "$pid" ] && [ -n "$st" ] && [ "$(start_of "$pid")" = "$st" ] && keep="$keep$pid|$st"$'\n'; done < "$PIDS"; printf '%s' "$keep" > "$PIDS"; }
register() { echo "$1|$(start_of "$1")" >> "$PIDS"; }

case "${1:-status}" in
  status) report; line; own_table; echo "peaks: ours $(cat "$STATE/peak_own")MB  mac $(cat "$STATE/peak_total")MB  project $(du -sm "$ROOT" | cut -f1)MB" ;;
  check)  enforce && line || exit 1
          P=$(du -sm "$ROOT" | cut -f1); [ "$P" -gt "$PROJECT_LIMIT_MB" ] && { echo "[guard] project is ${P}MB"; exit 1; }; exit 0 ;;
  watch)  while enforce; do sleep "${2:-2}"; done; exit 1 ;;
  register) register "$2" ;;
  stop-all) stop_ours all; : > "$PIDS"; report; line ;;
  run) shift; [ "$1" = "--" ] && shift
    # One heavy job at a time: later ones wait their turn. A job started from inside another one does not wait.
    if [ -z "${GUARD_HELD:-}" ]; then
      N=0; until mkdir "$STATE/lock" 2>/dev/null; do
        H=$(cat "$STATE/lock/pid" 2>/dev/null); if [ -n "$H" ] && ! kill -0 "$H" 2>/dev/null; then rm -f "$STATE/lock/pid"; rmdir "$STATE/lock" 2>/dev/null; continue; fi
        [ $N -eq 0 ] && echo "[guard] waiting for job $H"; N=$((N+1)); [ $N -gt 900 ] && { echo "[guard] waited 15 minutes, giving up"; exit 98; }; sleep 1
      done
      echo $$ > "$STATE/lock/pid"; trap 'rm -f "$STATE/lock/pid"; rmdir "$STATE/lock" 2>/dev/null' EXIT; export GUARD_HELD=$$
    fi
    prune; enforce || exit 1; line
    export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=1536}"
    "$@" & CHILD=$!; register $CHILD
    while kill -0 $CHILD 2>/dev/null; do enforce || { wait $CHILD 2>/dev/null; exit 99; }; sleep 1; done
    wait $CHILD; RC=$?; echo "[guard] exit $RC, peaks: ours $(cat "$STATE/peak_own")MB mac $(cat "$STATE/peak_total")MB"; exit $RC ;;
  *) echo "unknown command"; exit 2 ;;
esac
