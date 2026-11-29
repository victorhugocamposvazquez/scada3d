# SCADA 2.0 · Frío Industrial (Gemelo Digital 3D & Sinóptico 2D)

Interfaz SCADA de nueva generación para instalaciones de frío industrial (**NH₃ / R-717 + cascada CO₂ / R-744**), diseñada para sustituir los HMI heredados sin trauma de adaptación.

## Arquitectura y Capacidades
- **Motor 3D PBR Cinematográfico (`React Three Fiber` + `Three.js`)**:
  - Entorno HDRI industrial 100% *offline* (`<Environment>` + `<Lightformer>`), apto para redes de planta sin internet.
  - Suelo epoxi con **reflejos planares en tiempo real** (`MeshReflectorMaterial`), mapas PBR de albedo/rugosidad/relieve y post-procesado óptico (**Bloom + Vignette + ACES Filmic**).
  - Lentes operativas en vivo: **Realista**, **Térmico** y **Flujo de refrigerante**, más modo **Noche / Día**, **Corte de cámaras** y **Tour automático**.
- **Pipeline `.glb` CAD listo para producción (`src/scene/AssetModelLoader.tsx`)**:
  - Registra tus modelos CAD en `src/data/assetRegistry.ts` o carga un `.glb` local desde el Inspector de cualquier equipo para sustituirlo en caliente con auto-escalado y sombras PBR.
- **SCADA 2D Realista 2.5D (`src/synoptic/Scada2DCanvas.tsx`)**:
  - Sinóptico ilustrado de alta precisión (compresores, depósitos ASME seccionados con nivel dinámico, condensadores con bruma, cámaras en corte, manómetros analógicos y flujo animado) sincronizado en tiempo real con el 3D y disponible en modo **Híbrido**.
- **UX Móvil Operador en Planta + Escritorio**:
  - Ficha inferior flotante en 2 alturas (`Compacto` ↔ `Ampliado`) que nunca oculta la vista global superior de la planta.
  - Directorio de **Equipos agrupado por subsistema**, Copiloto de optimización energética IA, simulador de fallos (puerta abierta, alta presión, fuga NH₃) y registro de alarmas **ISA-18.2**.

## Desarrollo Local
```bash
npm install
npm run dev
```

## Compilación Producción
```bash
npm run build
```