fix13 stable field world

This patch intentionally syncs server-owned monsters only in FIELD mode.
Dungeon monsters remain local for now, so they should not disappear when entering dungeon.

Install:
1. Copy all files to C:\Users\kakik\aetherion-mmo and overwrite.
2. npm install ws
3. node fix13_stable_field_world.cjs
4. Close old server/vite/cloudflared windows.
5. run_online.bat
