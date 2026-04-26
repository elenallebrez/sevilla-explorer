# Grafo de Conocimiento: Turismo en Sevilla

## ¿Qué es un grafo de conocimiento?

Imagina una red de puntos conectados entre sí. Cada punto es una cosa del mundo real: la Giralda, un restaurante, un horario, un precio. Cada línea que une dos puntos es una relación: "la Giralda **está en** el barrio de Santa Cruz", "el Alcázar **tiene tarifa** de 14,50 €", "el Parque de María Luisa **está cerca de** la Plaza de España".

Eso es un grafo de conocimiento: información estructurada en forma de red, donde los datos no son celdas sueltas de una hoja de cálculo sino hechos conectados que un sistema puede interpretar, consultar y razonar.

Este grafo modela el turismo en Sevilla usando el estándar **RDF/OWL** de la Web Semántica. Está escrito en formato Turtle (`.ttl`) y cuenta con más de **5.200 líneas** de definiciones.

---

## La ontología: el "plano" del grafo

Antes de meter datos, se define la **ontología**: el vocabulario, las reglas y las categorías que organizan todo. Es como diseñar los planos de un edificio antes de construirlo.

| Campo | Valor |
|---|---|
| Nombre | Ontología de Turismo de Sevilla |
| URI base | `http://www.semanticweb.org/turismoSevilla` |
| Fecha de creación | 20 de abril de 2026 |
| Versión | 2026-04-20 |
| Lenguaje | OWL 2 + RDF + RDFS + SHACL |

### Vocabularios externos reutilizados

El grafo no parte de cero. Reutiliza vocabularios ya existentes y reconocidos mundialmente, lo que permite que otros sistemas lo entiendan sin explicaciones extra:

| Prefijo | Vocabulario | Para qué se usa |
|---|---|---|
| `schema:` | Schema.org | Alinear clases (`schema:TouristAttraction`, `schema:Event`) y propiedades (`schema:duration`) |
| `dcterms:` | Dublin Core | Documentar fuentes bibliográficas (`dcterms:source`) |
| `geo1:` | WGS84 (W3C) | Coordenadas geográficas estándar (`geo1:lat`, `geo1:long`) |
| `owl:` | OWL 2 (W3C) | Lógica de la ontología, restricciones, propiedades especiales |
| `rdfs:` | RDF Schema (W3C) | Jerarquía de clases, etiquetas, comentarios |
| `sh:` | SHACL (W3C) | Validación de la calidad de los datos |
| `xsd:` | XML Schema | Tipos de datos (`xsd:decimal`, `xsd:dateTime`, etc.) |

---

## Las clases: las categorías de cosas

Una **clase** es una categoría. Igual que en el mundo real decimos "esto es un museo" o "esto es un evento", en el grafo cada cosa pertenece a una clase.

Las clases están organizadas en jerarquía, de lo más general a lo más concreto. Una clase hija **hereda** todo lo que define a su clase madre.

### Árbol de clases

```
EntidadLocalizable               ← todo lo que tiene ubicación geográfica
│
├── RecursoTuristico             ← recursos de interés turístico (≈ schema:TouristAttraction)
│   │
│   └── LugarVisitable           ← lugares físicos que se pueden visitar
│       ├── Monumento            → Giralda, Catedral, Torre del Oro...
│       ├── EspacioVerde         → Parque de María Luisa, Jardines de Murillo...
│       ├── ZonaPaseo            → Calle Sierpes, Alameda de Hércules...
│       ├── Compras
│       │   ├── CentroComercial  → Nervión Plaza, Los Arcos...
│       │   └── Tienda           → Centro Cerámica Triana...
│       ├── Gastronomia
│       │   ├── Restaurante      → Abantal, Agustina...
│       │   ├── Bar              → Abacería Bañadera, El Rinconcillo...
│       │   └── MercadoGastronomico → Mercado de la Encarnación...
│       └── Ocio
│           ├── EspacioCultural
│           │   └── Museo        → Museo de Bellas Artes, Museo Arqueológico...
│           ├── EspacioDeportivo → Estadio Ramón Sánchez-Pizjuán...
│           └── EspacioFamiliar  → Aquopolis, Isla Mágica...
│
└── Evento                       ← actividades con fecha o temporada (≈ schema:Event)
    ├── EventoCultural           → Bienal de Flamenco, Corpus Christi...
    ├── EventoDeportivo          → eventos deportivos
    └── EventoGastronomico       → Cuchareando, Binómico...

ZonaUrbana                       ← divisiones del territorio sevillano
├── Barrio                       → Santa Cruz, La Macarena, Triana...
├── Distrito                     → San Pablo-Santa Justa...
└── ZonaTuristica                → El Arenal, Sevilla del 29, La Cartuja...

Horario                          ← franjas horarias reutilizables
Tarifa                           ← precios estructurados por colectivo
Periodicidad                     ← Anual, Bienal, Diaria...
DiaSemana                        ← Lunes, Martes... Domingo
TipoVisitante                    ← Adultos, Niños, Estudiantes...
InteresTuristico                 ← Historia, Arte, Gastronomía, Familias...
```

**Total: 34 clases definidas.**

---

## Las propiedades: las relaciones entre cosas

Las propiedades son las "líneas" del grafo. Hay dos tipos:

### Propiedades de objeto (relacionan dos cosas del grafo)

| Propiedad | De qué | A qué | Significado | Especial |
|---|---|---|---|---|
| `estaCercaDe` | EntidadLocalizable | EntidadLocalizable | Dos lugares son próximos turísticamente | Simétrica: si A está cerca de B, B está cerca de A |
| `estaEnZona` | LugarVisitable | ZonaUrbana | Un lugar pertenece a una zona | — |
| `contieneRecurso` | ZonaUrbana | RecursoTuristico | Una zona agrupa recursos | Inversa de `estaEnZona` |
| `tieneHorario` | LugarVisitable | Horario | Horario operativo del lugar | Valores solo de tipo Horario |
| `tieneTarifa` | LugarVisitable | Tarifa | Precio estructurado del lugar | Valores solo de tipo Tarifa |
| `tienePeriodicidad` | Evento | Periodicidad | Con qué frecuencia se celebra | Exactamente 1 por evento |
| `seCelebraEn` | Evento | ZonaUrbana | Zona donde ocurre el evento | — |
| `recomendadoPara` | RecursoTuristico | InteresTuristico | Perfil de visitante recomendado | — |
| `tieneColectivo` | Tarifa | TipoVisitante | A quién aplica ese precio | — |
| `aplicaEnDia` | Horario | DiaSemana | Días de la semana del horario | — |
| `esParteDe` | RecursoTuristico | RecursoTuristico | Un recurso es subconjunto de otro | Transitiva: si A es parte de B y B de C, A es parte de C |

### Propiedades de datos (relacionan una cosa con un valor concreto)

| Propiedad | Tipo de dato | Ejemplos de valor |
|---|---|---|
| `latitud` | Decimal | `37.386529` |
| `longitud` | Decimal | `-5.982430` |
| `direccion` | Texto | `"Calle Mateos Gago, 1"` |
| `telefonoContacto` | Texto | `"+34 954 502 323"` |
| `sitioWebOficial` | URI | `https://www.catedral.es` |
| `fuenteReferencia` | URI | Fuente documental de los datos |
| `precioEntrada` | Decimal | `14.5` |
| `precioEntradaMin` | Decimal | `0.0` |
| `precioEntradaMax` | Decimal | `29.5` |
| `esGratis` | Booleano | `true` / `false` |
| `duracionISO` | Duración | `"PT90M"` (90 minutos) |
| `duracionEstimada` | Entero | `90` (minutos) |
| `horaApertura` | Hora | `"10:00:00"` |
| `horaCierre` | Hora | `"18:00:00"` |
| `horarioNoDisponible` | Booleano | `true` si hay que consultar la web |
| `fechaInicio` | Fecha-hora | `"2026-09-09T00:00:00"` |
| `fechaFin` | Fecha-hora | `"2026-10-03T23:59:59"` |
| `mesInicio` | Entero (1–12) | `9` (septiembre) |
| `mesFin` | Entero (1–12) | `10` (octubre) |
| `importeTarifa` | Decimal | `14.5` |
| `esTarifaGratuita` | Booleano | `true` / `false` |
| `condicionTarifa` | Texto | `"Menores de 16 años con carnet"` |
| `observacionesHorario` | Texto | `"Horario variable; consultar web"` |

**Total: 11 propiedades de objeto + 28 propiedades de datos.**

Varias propiedades son **funcionales**: significa que solo puede haber un valor por individuo. Por ejemplo, `latitud` es funcional porque un lugar tiene exactamente una latitud, no dos.

---

## Los individuos: los datos concretos

Los individuos son las instancias reales. Son la Giralda concreta, el restaurante Abantal real, el horario de los lunes de la Catedral.

### Cuántos hay

| Tipo | Ejemplos | Cantidad aprox. |
|---|---|---|
| Lugares visitables (monumentos, museos, restaurantes, bares, espacios...) | Giralda, Alcázar, Abantal, El Rinconcillo | ~80 |
| Zonas urbanas (barrios, zonas turísticas, distritos) | Santa Cruz, Triana, El Arenal | ~20 |
| Eventos | Bienal de Flamenco, Feria de Abril, Corpus Christi | ~15 |
| Tarifas estructuradas | Tarifa general Alcázar, Tarifa niños Aquopolis | ~40 |
| Horarios reutilizables | Horario diario 10h-18h, Abierto 24h, Consultar web | ~20 |
| Vocabularios controlados (días, periodicidades, intereses, tipos de visitante) | Lunes, Anual, Familias, Estudiantes | ~25 |

**Total: más de 200 individuos.**

### Ejemplo de individuo completo

Así se ve en el grafo la Giralda:

```
:Giralda
  a :Monumento ;                           ← es un Monumento
  rdfs:label "Giralda"@es ;               ← nombre en español
  :direccion "Avenida de la Constitución" ;
  :latitud 37.386002 ;                     ← coordenadas GPS
  :longitud -5.992479 ;
  :estaEnZona :SantaCruz ;                 ← está en el barrio de Santa Cruz
  :esParteDe :CatedralDeSevilla ;          ← forma parte de la Catedral
  :estaCercaDe :CatedralDeSevilla ;        ← cerca de la Catedral
  :tieneTarifa :Tarifa_Giralda_General ;   ← tiene tarifa estructurada
  :recomendadoPara :Historia, :ArteYCultura ;
  owl:sameAs <https://dbpedia.org/resource/Giralda> .  ← enlace global a DBpedia
```

---

## Restricciones OWL: las reglas de lógica

OWL permite añadir reglas que los sistemas pueden usar para razonar automáticamente. No es solo guardar datos, es declarar qué tiene sentido y qué no.

### Restricciones de tipo (allValuesFrom / someValuesFrom)

- Todo `LugarVisitable` que tenga un horario, ese horario **debe ser** de clase `Horario`. No vale un número, no vale un texto.
- Todo `LugarVisitable` que tenga una tarifa, esa tarifa **debe ser** de clase `Tarifa`.
- Todo `LugarVisitable` **debe estar** en al menos una `ZonaUrbana`.
- Todo `Evento` **debe celebrarse** en al menos una `ZonaUrbana`.

### Cardinalidad exacta

- Todo `Evento` tiene **exactamente una** `Periodicidad`. No puede tener dos, ni ninguna.

### Clases disjuntas

Estas clases **no pueden solaparse**. Un individuo no puede pertenecer a dos clases disjuntas a la vez:

- `Bar` es disjunto con `Restaurante` y con `MercadoGastronomico`
- `Restaurante` es disjunto con `MercadoGastronomico`
- `CentroComercial` es disjunto con `Tienda`

Si alguien declara por error que El Rinconcillo es a la vez un `Bar` y un `Restaurante`, un razonador OWL detecta la contradicción.

### Propiedades especiales

| Tipo | Propiedad | Qué significa |
|---|---|---|
| Simétrica | `estaCercaDe` | Si A está cerca de B, entonces B está cerca de A |
| Transitiva | `esParteDe` | Si la Giralda es parte de la Catedral y la Catedral es parte del conjunto histórico, la Giralda es parte del conjunto histórico |
| Funcional | `latitud`, `longitud`, `horaApertura`, `horaCierre`... | Solo un valor permitido por individuo |

---

## Enlazado externo: el grafo conectado al mundo

Una de las características más importantes es que el grafo no existe de forma aislada. **12 recursos están enlazados directamente con DBpedia** (la versión estructurada de Wikipedia) mediante `owl:sameAs`:

| Recurso en el grafo | Enlace en DBpedia |
|---|---|
| Giralda | `dbpedia.org/resource/Giralda` |
| Catedral de Sevilla | `dbpedia.org/resource/Seville_Cathedral` |
| Alcázar de Sevilla | `dbpedia.org/resource/Alcázar_of_Seville` |
| Torre del Oro | `dbpedia.org/resource/Torre_del_Oro` |
| Plaza de España | `dbpedia.org/resource/Plaza_de_España,_Seville` |
| Parque de María Luisa | `dbpedia.org/resource/Maria_Luisa_Park` |
| Archivo de Indias | `dbpedia.org/resource/General_Archive_of_the_Indies` |
| Alameda de Hércules | `dbpedia.org/resource/Alameda_de_Hércules` |
| Santa Cruz (barrio) | `dbpedia.org/resource/Santa_Cruz,_Seville` |
| Estadio Benito Villamarín | `dbpedia.org/resource/Estadio_Benito_Villamarín` |
| Estadio Ramón Sánchez-Pizjuán | `dbpedia.org/resource/Ramón_Sánchez_Pizjuán_Stadium` |
| Archivo General de Indias | `dbpedia.org/resource/General_Archive_of_the_Indies` |

Esto significa que cualquier sistema externo que consulte DBpedia sobre la Giralda puede saber que es el mismo recurso que el de este grafo, y combinar ambas fuentes automáticamente.

---

## Modelado de tarifas: un ejemplo de semántica profunda

En lugar de guardar el precio como un número simple (`precio: 14.5`), el grafo modela cada tarifa como un objeto completo:

```
:Tarifa_Alcazar_General
  a :Tarifa ;
  :importeTarifa 14.5 ;
  :esTarifaGratuita false ;
  :tieneColectivo :Adultos ;
  :condicionTarifa "Entrada general" .

:Tarifa_Alcazar_Ninos
  a :Tarifa ;
  :importeTarifa 0.0 ;
  :esTarifaGratuita true ;
  :tieneColectivo :Ninos ;
  :condicionTarifa "Gratis menores de 16 años" .
```

Esto permite responder preguntas como:
- "¿Qué lugares son gratuitos para estudiantes?"
- "¿Cuál es el precio máximo entre todos los museos?"
- "¿Qué recursos tienen tarifa gratuita para mayores?"

Con un precio como número simple, esas preguntas serían imposibles de responder de forma precisa.

---

## Modelado de horarios: reutilización inteligente

Los horarios se definen una vez y se reutilizan en todos los lugares que los comparten. Así no se repite información:

```
:Horario_Gastro_Diario_1300_1600
  a :Horario ;
  :horaApertura "13:00:00" ;
  :horaCierre "16:00:00" ;
  :aplicaEnDia :Lunes, :Martes, :Miercoles, :Jueves, :Viernes, :Sabado, :Domingo .
```

Este horario lo usan decenas de restaurantes. Si el horario cambia, se actualiza en un único lugar y todos los recursos que lo referencian quedan actualizados automáticamente.

---

## Relaciones de proximidad: la red del grafo

La propiedad `estaCercaDe` conecta lugares próximos entre sí. Es **simétrica** (declarada como `owl:SymmetricProperty`), lo que significa que la relación vale en los dos sentidos.

Hay decenas de conexiones de este tipo. Por ejemplo, el Mercado de la Encarnación está cerca del CICUS, el CICUS está cerca de Casa de Pilatos, etc. Esto permite consultas como "¿qué puedo visitar cerca de la Giralda sin alejarme más de un paso?"

Las **zonas turísticas** agrupan recursos con `contieneRecurso`:

```
:SantaCruz :contieneRecurso :Giralda, :CatedralDeSevilla, :Alcazar, 
                              :ArchivoDeIndias, :HospitalDeLosVenerables ...
```

---

## SHACL: el sistema de validación de calidad

SHACL es un lenguaje para verificar que los datos del grafo cumplen ciertas reglas. Funciona como un conjunto de tests automáticos.

El grafo tiene **46 formas de validación (shapes)**. Algunos ejemplos:

| Qué valida | Regla |
|---|---|
| Coordenadas | Monumentos y museos deben tener latitud y longitud |
| Par obligatorio | Si hay latitud, debe haber longitud (y viceversa) |
| Rango de precios | El importe de una tarifa no puede ser negativo (≥ 0) |
| Rango de meses | `mesInicio` y `mesFin` deben estar entre 1 y 12 |
| Tipos correctos | Los valores de `tieneTarifa` deben ser individuos de clase `Tarifa` |
| Sin ciclos | `esParteDe` no puede crear ciclos (A parte de B parte de A) |
| Reciprocidad | Si A está cerca de B, B debe estar cerca de A |
| Coherencia zonal | Si un lugar dice estar en una zona, esa zona debe contenerlo |
| Uso correcto de sameAs | DBpedia y Wikipedia no se usan como `fuenteReferencia` sino como `owl:sameAs` |

Las validaciones tienen dos niveles de severidad:
- **Violation**: error grave que rompe la consistencia del grafo
- **Warning**: aviso de algo que conviene mejorar pero no es crítico

---

## Resumen estadístico

| Elemento | Cantidad |
|---|---|
| Clases definidas | 34 |
| Propiedades de objeto | 11 |
| Propiedades de datos | 28 |
| Individuos totales | ~200 |
| Lugares turísticos modelados | ~80 |
| Zonas urbanas | ~20 |
| Eventos | ~15 |
| Tarifas estructuradas | ~40 |
| Horarios reutilizables | ~20 |
| Enlazados con DBpedia (`owl:sameAs`) | 12 |
| Formas de validación SHACL | 46 |
| Líneas de código TTL | ~5.200 |

---

## ¿Para qué sirve todo esto?

Con este grafo se pueden hacer consultas que serían imposibles con una base de datos normal:

- "Dame todos los monumentos gratuitos del barrio de Santa Cruz ordenados por duración de visita"
- "¿Qué restaurantes están cerca de la Giralda y abren los domingos?"
- "¿Qué eventos culturales se celebran en septiembre en Sevilla?"
- "¿Cuántos lugares tienen tarifa gratuita para niños?"
- "Dame una ruta por el Arenal con todos los recursos que están en esa zona"

Todo esto usando el lenguaje **SPARQL**, el estándar de consulta para grafos RDF, sin necesidad de conocer cómo están almacenados los datos internamente.
