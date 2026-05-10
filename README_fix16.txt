fix16 bob/chest/serverAI

Why this fix exists:
- Server monster IDs are strings like m_0.
- The render loop used Math.sin(tick + m.id), which becomes NaN.
- Body and HP were drawn at NaN coordinates, so only the shadow was visible.
- updateChestsFix15 existed but was never called.

Install:
1. Copy files to C:\Users\kakik\aetherion-mmo.
2. Run: node fix16_bob_chest_loop_server_ai.cjs
3. Restart all 3 online windows.
