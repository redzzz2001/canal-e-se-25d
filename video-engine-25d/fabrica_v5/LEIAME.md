# Fábrica v5

Cada vídeo nasce assim: `canais.py` (perfil do canal) → `criador.py` (agentes: tema, 3 roteiros, eleição, revisão, gancho) → `momentos.py` (49 cenas já dirigidas) → `motor/` (Three.js) → Juiz olha os quadros → `producao.py` renderiza, valida e agenda no YouTube.

- **Nota mínima 7:** abaixo disso nada é postado.
- `ouro.py`: episódio modelo de cada canal. É a estreia e o exemplo que o agente segue.
- Novo canal: um perfil em `canais.py` e um modelo em `ouro.py`.
- Nova cena: uma função em `momentos.py` com `@m(...)`.
- Testar sem postar: Actions → *Fabrica Diaria v5* → Run workflow → marque **Teste**.
- Login expirado: `nuvem/religar_canais.ps1`.
