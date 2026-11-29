# Guía de Pipeline Blender → `.glb` para SCADA 3D (Fotorrealismo 60 FPS)

Esta guía define el estándar exacto para pasar de **CAD industriales reales** (`.STEP`, `.IGES`, `.FBX`) a modelos **`.glb` listos para producción** que se integran en `SCADA 3D` con el HDRI fotográfico `/hdri/industrial_warehouse.hdr` y sombras PBR en tiempo real.

---

## 1. Los 5 modelos `.glb` clave (cubren el 90 % de cualquier planta)

| Archivo destino (`public/models/`) | Equipo | Presupuesto de triángulos | Peso objetivo (Draco) | Fuentes CAD gratuitas habituales |
| :--- | :--- | :---: | :---: | :--- |
| `comp-screw.glb` | Compresor de tornillo NH₃/CO₂ (motor + bancada + separador) | 25k – 45k | 0.6 – 1.5 MB | **Bitzer** (WebCAD), **GrabCAD** (*Mycom / GEA / Sabroe screw compressor*), **TraceParts** |
| `vessel-asme.glb` | Separador / Recipiente ASME con bridas, válvulas y visores | 12k – 20k | 0.3 – 0.7 MB | **GrabCAD** (*ASME pressure vessel*), **TraceParts** |
| `condenser-evap.glb` | Condensador evaporativo axial (Evapco / BAC) | 18k – 30k | 0.4 – 1.0 MB | **Evapco** / **BAC** BIM-Revit/CAD, **GrabCAD** |
| `evaporator-unit.glb` | Aeroevaporador industrial de techo | 10k – 18k | 0.3 – 0.6 MB | **Güntner** (GPC CAD export), **Friga-Bohn** |
| `valve-station.glb` | Estación de válvulas motorizadas / solenoide + manómetro | 6k – 12k | 0.2 – 0.4 MB | **Danfoss** (Coolselector / CAD 3D), **Parker** |

---

## 2. Preparación rápida en Blender 4.x (10–15 min por equipo)

1. **Importar el CAD:**
   - Si viene en `.STEP`, usa el add-on gratuito *STEPper* o conviértelo gratis en **FreeCAD** → exportar `.obj` / `.glb` e importar en Blender.
2. **Escala y Origen (CRÍTICO):**
   - Trabaja en **metros** (`1 unidad = 1 metro`).
   - Centra el modelo en `X = 0`, `Z = 0` y apoya la base exactamente en **`Y = 0` (en Blender `Z = 0`, el exportador glTF convierte Z-up → Y-up automáticamente)**.
   - Aplica transformaciones: `Ctrl + A` → **All Transforms**.
3. **Reducir geometría para 60 FPS en móvil:**
   - Elimina tornillería interna invisible y piezas interiores que nunca se ven desde fuera.
   - Aplica el modificador **Decimate** (Collapse / Planar) hasta quedar dentro del presupuesto de la tabla anterior.
   - Usa **Shade Auto Smooth** (o *Weighted Normal*) para que los cilindros y carcasas fundidas se vean perfectamente lisos sin miles de polígonos.
4. **Materiales PBR realistas (`Principled BSDF`):**
   - **Acero inoxidable cepillado:** `Base Color #d8e0e8`, `Metallic 0.85`, `Roughness 0.22–0.28` (+ mapa de ruido/cepillado fino).
   - **Hierro fundido pintado (azul Mycom/Bitzer):** `Base Color #154c8a`, `Metallic 0.35`, `Roughness 0.36` (+ *Clearcoat 0.25* para brillo de esmalte industrial).
   - **Tubería aislada aluminio:** `Base Color #cfd8e3`, `Metallic 0.82`, `Roughness 0.28`.
   - **Bridas / válvulas de acero oscuro:** `Base Color #27303c`, `Metallic 0.80`, `Roughness 0.35`.
   - *(Opcional nivel cine)*: hornea un mapa de **Ambient Occlusion (AO)** en Blender (Cycles, `1024×1024`) y conéctalo a la entrada **glTF Material Output → Occlusion** para lograr sombras de contacto hiperrealistas en cada grieta y tornillo.
5. **Configuración exacta de exportación (`File → Export → glTF 2.0 (.glb)`):**
   - **Format:** `glTF Binary (.glb)`
   - **Transform:** `+Y Up` ✅
   - **Geometry:** `Apply Modifiers` ✅, `UVs` ✅, `Normals` ✅
   - **Compression:** **Draco Mesh Compression** ✅ (Nivel `6`, Quantization por defecto)
   - **Material / Images:** `WebP` o `JPEG` (máximo `1024×1024` px)

---

## 3. Cómo probar tu `.glb` al instante en SCADA 3D

1. Abre tu app de **SCADA 3D** (en Vercel o local).
2. Haz clic en cualquier equipo (por ejemplo `COMP-01`).
3. En el panel derecho (**Ficha**), baja a **Modelo CAD Blender (.glb)** y pulsa **Cargar .glb**.
4. Ajusta **Escala** y **Rotación Y** en tiempo real hasta que encaje con las tuberías y la bancada.

---

## 4. Cómo dejarlo fijo en producción

1. Copia tus archivos `.glb` en `public/models/` (por ejemplo `public/models/comp-screw.glb`).
2. Regístralos en `src/data/assetRegistry.ts`:

```ts
export const DEFAULT_GLB_BY_TYPE: Partial<Record<AssetType, GlbModelConfig>> = {
  compressor: { url: '/models/comp-screw.glb', scale: 1.0, rotation: [0, Math.PI / 2, 0] },
  vessel:     { url: '/models/vessel-asme.glb', scale: 1.0, rotation: [0, 0, 0] },
  condenser:  { url: '/models/condenser-evap.glb', scale: 1.0, rotation: [0, 0, 0] }
};
```

3. Haz commit + push y **SCADA 3D** los cargará automáticamente con descompresión Draco, reflejos del HDRI fotográfico `/hdri/industrial_warehouse.hdr` y sombras PBR.
