# run_backend.py
import os
import sys
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
import subprocess

def run_cmd(args):
    print(f"Running command: {' '.join(args)}")
    result = subprocess.run(args, capture_output=False, text=True)
    if result.returncode != 0:
        print(f"Command failed with exit code {result.returncode}")
        sys.exit(result.returncode)

def main():
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(backend_dir)
    
    print("--- LeadForge Python Backend Auto-Runner ---")
    
    # 1. Install pip requirements
    print("Installing requirements from requirements.txt...")
    run_cmd([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
    
    # 2. Install Playwright browser dependencies
    print("Installing Playwright chromium browser...")
    run_cmd([sys.executable, "-m", "playwright", "install", "chromium"])
    
    # 3. Start main server
    print("Starting FastAPI app...")
    # We execute main.py directly
    run_cmd([sys.executable, "main.py"])

if __name__ == "__main__":
    main()
