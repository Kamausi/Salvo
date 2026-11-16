"""Shared token format for tools/unbundle.py and tools/bundle.py.

The standalone game (index.html) is a single file. Its editable form under src/ uses
three kinds of tokens, each replaced by tools/bundle.py:

  @@SALVO_INCLUDE:<path>@@    the whole text of src/<path> (scripts, styles)
  @@SALVO_ASSET:<path>@@      base64 of the bytes of src/<path> (binary assets)
  @@SALVO_JSON_HTML:<path>@@  {"html": <src/<path> bundled>} as a JSON literal,
                              used for the Zombies document embedded in game.js

Paths are relative to src/. Tokens never span lines.
"""
import re

TOKEN = re.compile(r"@@SALVO_(INCLUDE|ASSET|JSON_HTML):([A-Za-z0-9_./-]+)@@")


def json_html(obj_json: str) -> str:
    # The Zombies document is stored as JSON with "</" escaped so that no
    # "</script>" ends the outer script element early.
    return obj_json.replace("</", "<\\/")
