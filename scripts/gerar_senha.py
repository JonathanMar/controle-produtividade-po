#!/usr/bin/env python3
"""Gera as variáveis de ambiente do login. A senha é digitada aqui e não é gravada nem enviada a lugar nenhum."""
import getpass
import hashlib
import secrets
import sys
import unicodedata

MINIMO = 12


def hash_senha(senha: str, sal: bytes) -> str:
    dados = unicodedata.normalize("NFKC", senha).encode()
    return f"{sal.hex()}:{hashlib.scrypt(dados, salt=sal, n=16384, r=8, p=1, dklen=64).hex()}"


if __name__ == "__main__":
    senha = getpass.getpass(f"Nova senha (mínimo {MINIMO} caracteres): ")
    if len(senha) < MINIMO:
        sys.exit("Senha curta demais. Dica: use quatro palavras aleatórias.")
    if senha != getpass.getpass("Repita a senha: "):
        sys.exit("As senhas não conferem. Nada foi gerado.")
    print("\nCadastre na Vercel (Settings > Environment Variables), marcadas como Sensitive:\n")
    print("LOGIN_USUARIO=<o nome de usuário que você quiser>")
    print(f"LOGIN_SENHA_HASH={hash_senha(senha, secrets.token_bytes(16))}")
    print(f"SESSAO_SEGREDO={secrets.token_hex(32)}")
