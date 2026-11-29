# Librería de Modelos 3D (.glb) — SCADA 2.0

Esta carpeta permite sustituir cualquier equipo procedural de la planta por modelos CAD reales en formato **glTF binario (`.glb`)** optimizados (Draco / KTX2).

## Convención de nombres (sustitución automática)
Coloca tus modelos aquí y regístralos en `src/data/assetRegistry.ts`:
- `comp-screw.glb` — Compresor de tornillo industrial NH₃ / CO₂ (p. ej. Mycom, GEA, Bitzer, Sabroe)
- `vessel-asme.glb` — Separador / Recipiente ASME horizontal o vertical
- `condenser-evap.glb` — Condensador evaporativo axial (p. ej. Evapco, BAC)
- `evaporator-unit.glb` — Aeroevaporador de techo de cámara frigorífica (p. ej. Güntner, Friga-Bohn)

## Prueba instantánea sin tocar código
También puedes **arrastrar o cargar un archivo `.glb` local directamente desde el Inspector** de cualquier equipo en ejecución para visualizar tu propio modelo CAD dentro de la escena PBR con reflejos e iluminación HDRI en tiempo real.
