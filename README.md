# Fretboard Trainer

Treino para memorizar as notas do braço da guitarra. É só HTML, CSS e JS puros, sem build e sem dependências.

## Modos

- **Modo livre**: você clica numa casa do braço e responde qual nota é. Tem botão de casa aleatória (`R`) e um modo estudo que mostra todas as notas.
- **Desafio**: o app sorteia casas e você tem um tempo pra responder. Dá pra configurar:
  - tempo por nota (presets de 8s a 1,5s ou slider de 1–15s)
  - quais cordas entram (uma só, várias ou todas)
  - intervalo de casas (ex.: só da 5 à 12)
  - número de rodadas (10, 20, 50 ou infinito)
  - só notas naturais

  No fim aparece um resumo com precisão, tempo médio e as casas que você errou, que também ficam marcadas no braço.

## Aparência

- **Jackson**: escala de ébano com inlays shark fin e binding
- **Fender**: rosewood com bolinhas
- **Fender Maple**: maple com bolinhas pretas
- 12, 21, 22 ou 24 casas · nomes em C D E ou Dó Ré Mi · ♯, ♭ ou ambos · modo canhoto
- Som de corda sintetizado ao responder (dá pra desligar)

As configurações ficam salvas no navegador.

## Atalhos

| Tecla | Ação |
| --- | --- |
| `C D E F G A B` | responde a nota natural |
| `Shift` + letra | responde o sustenido (ex.: `Shift+F` = F#) |
| `R` | casa aleatória (modo livre) |
| `Enter` | começa o desafio |
| `Esc` | para o desafio / fecha o resumo |

## Rodando

Abra o `index.html` no navegador. Para publicar, ative o GitHub Pages no repositório (branch `main`, pasta raiz).
