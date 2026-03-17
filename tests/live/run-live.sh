#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════════════════╗"
echo "║  LeadForge — Live Lead Generation Test Run       ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""

# Create screenshots directory
mkdir -p tests/screenshots

REPORT="QA-LIVE-REPORT.md"
echo "# LeadForge Live QA Report" > $REPORT
echo "Date: $(date)" >> $REPORT
echo "" >> $REPORT

# PHASE 1 — Redis check
echo "▶ Phase 1: Checking Redis..."
if "C:/Program Files/Redis/redis-cli.exe" ping | grep -q "PONG"; then
  echo "✅ Redis is running"
  echo "- ✅ Redis: running" >> $REPORT
else
  echo "⚠️  Redis not running — attempting start..."
  "C:/Program Files/Redis/redis-server.exe" --daemonize yes
  sleep 2
  if "C:/Program Files/Redis/redis-cli.exe" ping | grep -q "PONG"; then
    echo "✅ Redis started successfully"
    echo "- ✅ Redis: started" >> $REPORT
  else
    echo "❌ Redis could not start"
    echo "   Try: sudo service redis-server start"
    echo "   OR set REDIS_URL= in .env to use Upstash"
    echo "- ❌ Redis: FAILED" >> $REPORT
    exit 1
  fi
fi

# PHASE 2 — Stack check
echo ""
echo "▶ Phase 2: Stack verification..."
node tests/setup/redis.check.js
node tests/setup/stack.check.js
echo "- ✅ Stack: all services up" >> $REPORT

# PHASE 3 — Hot Lead generation
echo ""
echo "▶ Phase 3: Running Hot Lead campaign..."
if npx playwright test tests/live/hot-leads.spec.js --reporter=list --timeout=700000; then
  echo "✅ Hot Lead tests PASSED"
  echo "- ✅ Hot Leads: PASSED" >> $REPORT
else
  echo "❌ Hot Lead tests FAILED"
  echo "- ❌ Hot Leads: FAILED" >> $REPORT
  EXIT_CODE=1
fi

# PHASE 4 — Cold Lead generation
echo ""
echo "▶ Phase 4: Running Cold Lead campaign..."
if npx playwright test tests/live/cold-leads.spec.js --reporter=list --timeout=700000; then
  echo "✅ Cold Lead tests PASSED"
  echo "- ✅ Cold Leads: PASSED" >> $REPORT
else
  echo "❌ Cold Lead tests FAILED"
  echo "- ❌ Cold Leads: FAILED" >> $REPORT
  EXIT_CODE=1
fi

# FINAL SUMMARY
echo ""
echo "╔══════════════════════════════════════════════════╗"
if [ -z "$EXIT_CODE" ]; then
  echo "║  ✅ ALL TESTS PASSED — REAL LEADS GENERATED     ║"
  echo "- **✅ FINAL STATUS: ALL PASSED**" >> $REPORT
else
  echo "║  ❌ SOME TESTS FAILED — CHECK OUTPUT ABOVE      ║"
  echo "- **❌ FINAL STATUS: FAILURES — CHECK LOGS**" >> $REPORT
fi
echo "╚══════════════════════════════════════════════════╝"
echo ""
echo "Screenshots saved to: tests/screenshots/"
echo "Report saved to: $REPORT"

exit ${EXIT_CODE:-0}
