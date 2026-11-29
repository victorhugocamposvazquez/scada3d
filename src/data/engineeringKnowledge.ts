export interface EngineeringRange {
  metric: string;
  normal: string;
  warning: string;
  note: string;
}

export interface EngineeringGuide {
  key: string;
  title: string;
  category: string;
  tagline: string;
  summary: string;
  whenToUse: string;
  healthyRanges: EngineeringRange[];
  alarmPlaybook: string[];
  standards: string[];
  plcTags: string[];
  studioPreview?: boolean;
}

export const ENGINEERING_GUIDES: Record<string, EngineeringGuide> = {
  compressor_nh3: {
    key: 'compressor_nh3',
    title: 'Compresor de Tornillo Industrial NH₃ (R-717)',
    category: 'Compresión Alta / Media',
    tagline: 'Corazón termodinámico de plantas logísticas y alimentarias de media y gran potencia (> 100 kW).',
    summary:
      'Eleva la presión y temperatura del vapor de amoniaco aspirado desde el separador de baja hasta la presión de condensación. La inyección de aceite refrigera los rotores, sella las holguras y lubrica cojinetes; después el separador coalescente recupera el aceite antes de enviar el gas caliente al condensador.',
    whenToUse:
      'Elegir tornillo con variador de frecuencia (VFD) cuando la carga térmica varía a lo largo del día (cámaras con tráfico de carretillas). Frente a pistones, ofrece menor vibración, mayor vida útil (> 40 000 h) y excelente rendimiento a carga parcial.',
    healthyRanges: [
      { metric: 'Temp. descarga', normal: '65 – 84 °C', warning: '> 92 °C', note: 'Superar 95 °C degrada el aceite y dispara consumo.' },
      { metric: 'Presión condensación', normal: '9.5 – 12.2 bar', warning: '> 14.5 bar', note: 'Cada +1 bar extra penaliza ~3–4 % el consumo eléctrico.' },
      { metric: 'Temp. aceite inyección', normal: '42 – 54 °C', warning: '> 62 °C', note: 'Revisar enfriador de aceite o válvula termostática.' },
      { metric: 'ΔP filtro aceite', normal: '< 0.8 bar', warning: '> 1.5 bar', note: 'Indica saturación de cartuchos spin-on.' }
    ],
    alarmPlaybook: [
      'Ante alta temperatura de descarga, verificar enfriador de aceite y presión en condensadores.',
      'Si salta sensor NH₃ > 25 ppm en sala, verificar enclavamiento de paro y arranque de extracción forzada.',
      'Evitar arranques sucesivos (< 10 min entre ciclos) para proteger devanados del motor.'
    ],
    standards: ['RSIF (RD 552/2019)', 'EN 378-2 / EN 378-3', 'PED 2014/68/UE'],
    plcTags: ['AI_SuctionBar', 'AI_DischargeBar', 'AI_DischargeTemp', 'AI_OilTemp', 'AO_VFD_Pct', 'DI_RunFeedback', 'DI_SafetyTrip']
  },

  compressor_co2: {
    key: 'compressor_co2',
    title: 'Compresor Booster CO₂ (R-744) en Cascada',
    category: 'Compresión Baja Temperatura',
    tagline: 'Etapa de baja (-38 °C) libre de toxicidad en zonas ocupadas, condensando contra el circuito de NH₃.',
    summary:
      'Comprime vapor de CO₂ desde túneles de congelación rápida (-38 °C) hasta una etapa intermedia (~4.8 bar / -10 °C) donde condensa en un intercambiador de placas contra el amoniaco de alta, logrando alta eficiencia energética con tuberías de diámetro muy reducido.',
    whenToUse:
      'Ideal cuando se exige congelación profunda (-35 a -42 °C) con máxima seguridad alimentaria (cero NH₃ en salas de proceso/túneles) y sin riesgo de entrada de aire por vacío en aspiración (el CO₂ siempre trabaja en sobrepresión).',
    healthyRanges: [
      { metric: 'Aspiración CO₂', normal: '0.9 – 1.4 bar', warning: '< 0.7 bar', note: 'Vigilar punto triple (-56.6 °C / 5.18 bar abs) al evacuar.' },
      { metric: 'Descarga intermedia', normal: '4.2 – 5.4 bar', warning: '> 6.5 bar', note: 'Depende del buen intercambio en la cascada NH₃/CO₂.' },
      { metric: 'Sobrecalentamiento', normal: '6 – 12 K', warning: '< 4 K', note: 'Bajo sobrecalentamiento aumenta riesgo de golpe de líquido.' }
    ],
    alarmPlaybook: [
      'Si sube la presión intermedia, revisar primero el nivel de NH₃ en el intercambiador de cascada.',
      'Comprobar que la unidad de mantenimiento en parado (standby chiller) proteja la presión de diseño durante paradas largas.'
    ],
    standards: ['RSIF (RD 552/2019)', 'EN 378', 'PED Categoría III/IV'],
    plcTags: ['AI_CO2_SuctBar', 'AI_CO2_DischBar', 'AI_SuperheatK', 'AO_BoosterVFD', 'DI_StandbyOK']
  },

  vessel_sep: {
    key: 'vessel_sep',
    title: 'Separador de Aspiración / Botella de Baja ASME',
    category: 'Recipientes y Bombeo',
    tagline: 'Protege los compresores contra golpes de líquido y alimenta por bomba las cámaras inundadas.',
    summary:
      'Recipiente a presión aislado térmicamente que recibe la mezcla bifásica que retorna de los evaporadores. Por gravedad y baja velocidad separa el vapor seco (que sube hacia los compresores) del líquido frío (que se acumula en el fondo para ser bombeado de nuevo a las cámaras).',
    whenToUse:
      'Imprescindible en instalaciones industriales inundadas/bombeadas con múltiples cámaras. Garantiza máximo coeficiente de transmisión térmica en los evaporadores y seguridad mecánica total en compresores.',
    healthyRanges: [
      { metric: 'Nivel de líquido', normal: '45 – 70 %', warning: '> 80 % ó < 20 %', note: 'Nivel > 85 % activa enclavamiento de paro por riesgo de arrastre de líquido.' },
      { metric: 'ΔP bombas NH₃', normal: '1.8 – 2.8 bar', warning: '< 1.2 bar', note: 'Caída de ΔP indica cavitación o filtro de aspiración sucio.' },
      { metric: 'Temp. saturación', normal: '-31 a -28 °C', warning: 'Desviación > 3 K', note: 'Confirmar calibración del transmisor de presión.' }
    ],
    alarmPlaybook: [
      'Ante nivel alto (> 80 %), comprobar cierre de válvulas de expansión/solenoides de alimentación desde el recipiente de alta.',
      'Ante fallo de bomba #1, verificar conmutación automática a bomba de reserva #2.',
      'Revisar purga periódica de aceite en el colector inferior del separador.'
    ],
    standards: ['ASME VIII Div. 1', 'PED 2014/68/UE', 'EN 378-2 (doble válvula de seguridad con llave 3 vías)'],
    plcTags: ['AI_LevelPct', 'AI_PressureBar', 'DI_HighLevelTrip', 'DI_Pump1Run', 'DI_Pump2Run', 'AI_PumpDiffBar']
  },

  vessel_rec: {
    key: 'vessel_rec',
    title: 'Recipiente de Líquido de Alta Presión ASME',
    category: 'Recipientes y Almacenamiento',
    tagline: 'Pulmón de refrigerante líquido condensado que absorbe variaciones de carga y permite mantenimiento.',
    summary:
      'Almacena el amoniaco líquido que sale por gravedad de los condensadores evaporativos y garantiza un sello líquido constante hacia las válvulas de expansión de la botella de baja, evitando que pase gas flash.',
    whenToUse:
      'Obligatorio en casi cualquier planta centralizada con carga variable. Se dimensiona normalmente para alojar al menos el 80 % de la carga total de refrigerante de la instalación en caso de bombeo de vacío (pump-down).',
    healthyRanges: [
      { metric: 'Nivel operativo', normal: '35 – 65 %', warning: '< 15 % ó > 80 %', note: 'Nunca superar el 80 % de llenado líquido por dilatación térmica.' },
      { metric: 'Subenfriamiento', normal: '1 – 3 K', warning: '< 0.5 K', note: 'Evita formación de burbujas en las líneas de alimentación.' }
    ],
    alarmPlaybook: [
      'Si el nivel cae por debajo del 15 % con carga estable, investigar posible fuga o acumulación anómala en el separador de baja.',
      'Verificar estado del purgador automático de gases incondensables si la presión supera la teórica de saturación.'
    ],
    standards: ['ASME VIII', 'PED 2014/68/UE', 'RSIF IF-06'],
    plcTags: ['AI_RecLevelPct', 'AI_HighPressBar', 'AI_LiquidTemp', 'DI_PurgerActive']
  },

  condenser_evap: {
    key: 'condenser_evap',
    title: 'Condensador Evaporativo Axial (NH₃ / Agua)',
    category: 'Condensación y Rechazo de Calor',
    tagline: 'Máxima eficiencia energética en climas cálidos aprovechando la temperatura de bulbo húmedo.',
    summary:
      'Condensa el gas caliente de descarga combinando pulverización de agua en circuito cerrado sobre un haz tubular con una corriente forzada de aire ascendente. Permite condensar 8–12 °C por debajo de un condensador seco, disparando el COP de la planta.',
    whenToUse:
      'Primera opción en plantas grandes de NH₃ en zonas cálidas con disponibilidad de agua tratada. Requiere plan estricto de prevención de legionela; si el cliente quiere eliminar agua pulverizada, usar Gas Cooler adiabático o condensador seco.',
    healthyRanges: [
      { metric: 'Approach (T_cond - T_bh)', normal: '3.0 – 5.5 K', warning: '> 7.0 K', note: 'Approach alto delata incrustación calcárea, boquillas atascadas o incondensables.' },
      { metric: 'Velocidad ventiladores', normal: '35 – 75 %', warning: '100 % sostenido', note: 'Controlar con VFD en presión flotante para ahorrar hasta 30 % en auxiliares.' },
      { metric: 'Conductividad balsa', normal: '800 – 1500 µS/cm', warning: '> 2000 µS/cm', note: 'Ajustar purga automática de desconcentración.' }
    ],
    alarmPlaybook: [
      'Ante alta presión con ventiladores al 100 %, comprobar bomba de pulverización, nivel de balsa y boquillas.',
      'Si el approach supera 7 K durante > 48 h, programar limpieza química de haz tubular y purga de incondensables.'
    ],
    standards: ['RD 487/2022 (Prevención Legionela)', 'UNE 100030', 'RSIF'],
    plcTags: ['AO_FanVfdPct', 'DI_SprayPumpRun', 'AI_OutletTemp', 'AI_WetBulbTemp', 'AI_Conductivity', 'DI_BasinLevelOK']
  },

  chamber_cold: {
    key: 'chamber_cold',
    title: 'Cámara Frigorífica de Congelados (-18 / -22 °C)',
    category: 'Servicios y Almacenamiento',
    tagline: 'Recinto isotérmico con aeroevaporadores bombeados y control de infiltración por puertas.',
    summary:
      'Mantiene producto congelado con mínima oscilación térmica mediante paneles sándwich PIR de 150–180 mm, evaporadores de techo alimentados por NH₃ bombeado, ventiladores EC modulantes y desescarche programado por gas caliente.',
    whenToUse:
      'Almacenamiento logístico y alimentario. El mayor enemigo energético de una cámara no es la pared, sino las aperturas prolongadas de puerta (infiltración de aire húmedo que forma escarcha en los evaporadores).',
    healthyRanges: [
      { metric: 'Desviación vs Consigna', normal: '±0.8 °C', warning: '> +2.5 °C', note: 'Revisar puertas, estado de desescarche o válvula solenoide de líquido.' },
      { metric: 'Tiempo puerta abierta', normal: '< 90 s', warning: '> 3 min', note: 'Activa alarma preventiva y frena ventiladores de evaporador para reducir entrada de humedad.' },
      { metric: 'Ciclos desescarche', normal: '2 – 3 / día', warning: '> 5 / día', note: 'Exceso de desescarches indica infiltración de aire exterior.' }
    ],
    alarmPlaybook: [
      'Si aparece alarma de puerta abierta, verificar barrera física/cortina de aire antes de forzar más compresión.',
      'Durante desescarche por gas caliente, comprobar que la bandeja de condensados drene correctamente.'
    ],
    standards: ['APPCC / Trazabilidad alimentaria (Reg. CE 852/2004)', 'RSIF (Alarma hombre encerrado obligatoria)'],
    plcTags: ['AI_RoomTemp', 'SP_RoomTemp', 'AI_HumidityPct', 'DI_DoorOpen', 'DO_DefrostCmd', 'AO_EvapFanPct', 'DI_ManTrappedAlarm']
  },

  tunnel_blast: {
    key: 'tunnel_blast',
    title: 'Túnel de Congelación Rápida (-38 °C · CO₂)',
    category: 'Proceso Intensivo',
    tagline: 'Abatimiento ultrarrápido de temperatura a corazón para preservar calidad celular del producto.',
    summary:
      'Somete el producto a aire a alta velocidad (4–6 m/s) y temperatura criogénica (-38 °C) alimentado por la etapa booster de CO₂, atravesando rápidamente la zona de cristalización máxima (-1 a -5 °C) para evitar macrocristales de hielo.',
    whenToUse:
      'Industria cárnica, pesquera, panadería y platos preparados donde la velocidad de congelación determina merma de peso y calidad comercial.',
    healthyRanges: [
      { metric: 'Temp. impulsión aire', normal: '-36 a -40 °C', warning: '> -32 °C', note: 'Comprobar carga del booster CO₂ y estado de escarcha en baterías.' },
      { metric: 'Velocidad ventiladores', normal: '85 – 100 %', warning: '< 70 % en ciclo', note: 'Reducir a 30 % automáticamente al completar la congelación (modo conservación).' }
    ],
    alarmPlaybook: [
      'Confirmar cierre hermético de puertas antes de lanzar ciclo intensivo.',
      'Asegurar secuencia de desescarche entre lotes para mantener el caudal de aire nominal.'
    ],
    standards: ['APPCC', 'EN 378', 'RSIF'],
    plcTags: ['AI_BlastTemp', 'AI_CoreProbeTemp', 'AO_BlastFansPct', 'DO_CycleActive', 'DO_DefrostCmd']
  },

  // --- CATÁLOGO DE INGENIERÍA PARA EL FUTURO STUDIO ---
  studio_gas_cooler: {
    key: 'studio_gas_cooler',
    title: 'Gas Cooler / Condensador en V Seco o Adiabático',
    category: 'Catálogo Studio · Condensación',
    tagline: 'Clave en CO₂ transcrítico y plantas que eliminan el riesgo de legionela.',
    summary:
      'Enfría gas CO₂ a alta presión (hasta 90–110 bar en modo transcrítico sin cambio de fase) o condensa refrigerantes sintéticos/naturales mediante baterías en V de aire forzado, con paneles adiabáticos humectados solo en picos de verano.',
    whenToUse:
      'Elegir en proyectos con CO₂ transcrítico, zonas con restricciones hídricas o clientes que desean quedar fuera del ámbito estricto de torres de refrigeración del RD 487/2022 (legionela). En el Studio requiere enlazar válvula de alta presión (HPV) y Flash Tank.',
    healthyRanges: [
      { metric: 'Approach salida CO₂', normal: '2.0 – 3.5 K', warning: '> 5.5 K', note: 'Revisar limpieza de aletas o activación del pre-enfriamiento adiabático.' },
      { metric: 'Presión transcrítica', normal: '75 – 98 bar', warning: '> 108 bar', note: 'Optimizada dinámicamente por curva óptima P_opt = f(T_out).' }
    ],
    alarmPlaybook: [
      'Comprobar limpieza exterior de baterías de aletas antes de cada verano.',
      'Verificar apertura correcta de válvula HPV ante picos de presión.'
    ],
    standards: ['PED Alta Presión (120–130 bar)', 'EN 378', 'F-Gas UE 2024/573'],
    plcTags: ['AI_GC_OutTemp', 'AI_GC_PressBar', 'AO_GC_FansPct', 'DO_AdiabaticPadOn', 'AO_HPV_Pct'],
    studioPreview: true
  },

  studio_plate_hx: {
    key: 'studio_plate_hx',
    title: 'Intercambiador de Placas Cascada / Glicol',
    category: 'Catálogo Studio · Intercambio',
    tagline: 'Acopla el circuito primario de NH₃ con CO₂ en cascada o con circuitos secundarios de agua glicolada.',
    summary:
      'Transfiere calor en contracorriente con altísima compacidad y mínima carga de refrigerante. Permite confinar el amoniaco exclusivamente en la sala de máquinas y distribuir frío seguro mediante CO₂ o propilenglicol por toda la fábrica.',
    whenToUse:
      'Imprescindible en arquitecturas de mínima carga de NH₃, bodegas, lácteas, industria farmacéutica o sistemas de recuperación de calor para agua caliente sanitaria (ACS) a 55–65 °C.',
    healthyRanges: [
      { metric: 'ΔT aproximación', normal: '2.5 – 4.5 K', warning: '> 6.5 K', note: 'Indica ensuciamiento interno o desequilibrio de caudales.' },
      { metric: 'Protección antihielo', normal: '> +2 °C sobre congel.', warning: '< +1 °C margen', note: 'Disparo inmediato por caudalímetro y sonda de salida glicol.' }
    ],
    alarmPlaybook: [
      'Verificar siempre interruptor de flujo (flow switch) antes de habilitar compresión.',
      'Comprobar concentración de glicol (% refractómetro) cada cambio de estación.'
    ],
    standards: ['PED 2014/68/UE', 'RSIF (Seguridad indirecta)'],
    plcTags: ['AI_PrimaryInTemp', 'AI_SecondaryOutTemp', 'DI_FlowSwitchOK', 'AI_DiffPressBar'],
    studioPreview: true
  }
};

export function getGuideForAsset(assetId: string, assetType: string): EngineeringGuide {
  if (assetId === 'COMP-03') return ENGINEERING_GUIDES.compressor_co2;
  if (assetType === 'compressor') return ENGINEERING_GUIDES.compressor_nh3;
  if (assetId === 'SEP-01') return ENGINEERING_GUIDES.vessel_sep;
  if (assetId === 'REC-01') return ENGINEERING_GUIDES.vessel_rec;
  if (assetType === 'condenser') return ENGINEERING_GUIDES.condenser_evap;
  if (assetType === 'tunnel') return ENGINEERING_GUIDES.tunnel_blast;
  return ENGINEERING_GUIDES.chamber_cold;
}
