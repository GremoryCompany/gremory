# Cenário da corrida (Blender)

Gera `assets/models/race/kit/*.glb`.

1. `baixar.py` baixa modelos e texturas CC0 do Poly Haven (`m:`, `t:` e `h:` + nome).
2. `sprites.py` desenha ramos, folhas, fachadas, letreiros e torcida.
3. `blender -b --factory-startup -P kit.py` modela, reduz e exporta os GLB (Blender 5.3).

Os caminhos no topo dos scripts apontam para a pasta de trabalho `G:/gremory-trabalho`.
Convenção: frente do modelo em +X, comprimento em Y, chão em z=0, medidas em metros.
