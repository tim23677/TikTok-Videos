# Wird von blender-xvfb.sh geladen: aktiviert das Addon und startet den MCP-Socket-Server.
import bpy, sys
bpy.ops.preferences.addon_enable(module="blender_mcp")
def start():
    bpy.ops.blendermcp.start_server()
    print("BlenderMCP-Server gestartet")
    return None
bpy.app.timers.register(start, first_interval=2.0)
