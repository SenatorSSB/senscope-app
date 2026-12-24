from pathlib import Path
import sys

COMPILER_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(COMPILER_ROOT))
