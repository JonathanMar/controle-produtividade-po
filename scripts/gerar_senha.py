#!/usr/bin/env python3
"""Gera as variáveis do login (senha + Google Authenticator). Nada é gravado nem enviado: tudo sai só neste terminal."""
import base64
import getpass
import hashlib
import hmac
import secrets
import struct
import sys
import time
import unicodedata

MINIMO = 12


def hash_senha(senha: str, sal: bytes) -> str:
    dados = unicodedata.normalize("NFKC", senha).encode()
    return f"{sal.hex()}:{hashlib.scrypt(dados, salt=sal, n=16384, r=8, p=1, dklen=64).hex()}"


def codigo(segredo: str, passo: int) -> str:
    h = hmac.new(base64.b32decode(segredo), struct.pack(">Q", passo), hashlib.sha1).digest()
    n = struct.unpack(">I", h[h[19] & 15 :][:4])[0] & 0x7FFFFFFF
    return f"{n % 1_000_000:06d}"


def confere(segredo: str, digitado: str) -> bool:
    passo = int(time.time() // 30)
    return digitado.replace(" ", "") in {codigo(segredo, p) for p in (passo - 1, passo, passo + 1)}


if __name__ == "__main__":
    print("Não mostre esta tela a ninguém: ela exibe as chaves do seu login.\n")
    senha = getpass.getpass(f"Nova senha (mínimo {MINIMO} caracteres): ")
    if len(senha) < MINIMO:
        sys.exit("Senha curta demais. Dica: use quatro palavras aleatórias.")
    if senha != getpass.getpass("Repita a senha: "):
        sys.exit("As senhas não conferem. Nada foi gerado.")

    segredo = base64.b32encode(secrets.token_bytes(20)).decode()
    print("\nNo Google Authenticator: + > Inserir chave de configuração")
    print("  Conta: Controle de Produtividade")
    print("  Chave:", " ".join(segredo[i : i + 4] for i in range(0, 32, 4)))
    print("  Tipo:  Com base no horário\n")
    for _ in range(5):
        if confere(segredo, input("Digite o código de 6 dígitos que apareceu: ")):
            break
        print("Não confere. Veja se a chave foi digitada certa e se o relógio do celular está automático.")
    else:
        sys.exit("Nada foi gerado. Apague a conta no aplicativo e rode de novo.")

    print("\nCódigo certo. Cadastre na Vercel (Settings > Environment Variables > Production, como Sensitive):\n")
    print("LOGIN_USUARIO=<o nome de usuário que você quiser>")
    print(f"LOGIN_SENHA_HASH={hash_senha(senha, secrets.token_bytes(16))}")
    print(f"LOGIN_TOTP_SEGREDO={segredo}")
    print(f"SESSAO_SEGREDO={secrets.token_hex(32)}")
    print(f"CHAVE_DADOS={secrets.token_hex(32)}")
    print("\nCHAVE_DADOS decifra os registros na nuvem: guarde uma cópia no gerenciador de senhas.")
    print("Se está só trocando a senha ou o celular, NÃO troque a CHAVE_DADOS que já existe.")
