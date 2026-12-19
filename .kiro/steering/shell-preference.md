---
inclusion: always
---

# Shell preference

- Do not use the Windows PowerShell shell for repository work.
- Run commands with bash inside WSL Debian: `wsl.exe -d Debian -- bash -lc "cd /mnt/c/Users/MuhammadAriffMukhris/learning/conf && <command>"`.
- When giving the user commands, give bash commands for Debian, not PowerShell.
- The user allows commits and pushes. Never commit `.env` files, keys or other secrets. Never force push.