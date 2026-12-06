# Roadmap de Jeseb Hub

Este documento recoge las funcionalidades que se consideran para la evolución de Jeseb Hub. Es una guía de prioridades y alcance inicial, no una fecha de entrega: el orden puede cambiar según las necesidades del proyecto y la experiencia de sus usuarios.

## Prioridades

### 1. Deudas y deudores

Registrar el dinero que el usuario debe y el que otras personas le deben, con saldos e historial de abonos.

- **MVP [x]:** crear una deuda indicando si el usuario debe o le deben, la persona, el monto, la descripción y las fechas relevantes.
- **Abonos [x]:** registrar pagos parciales, consultar su historial y calcular el saldo pendiente.
- **Integración con cuentas y transacciones [x]:** cada abono registra una transacción en la cuenta elegida, con categoría opcional; los egresos requieren saldo suficiente.
- **Seguimiento [x]:** distinguir deudas pendientes, vencidas y saldadas; mostrar un resumen útil.
- **Recordatorios [x]:** avisar antes del vencimiento con notificación interna y correo electrónico opcional; los días de antelación se configuran por deuda y hay un valor por defecto en las preferencias.
- **Más adelante [ ]:** evaluar intereses, exportación propia del módulo y mejoras de recordatorios (evaluación inmediata al crear o editar una deuda y limpieza de avisos obsoletos).

Los saldos deben derivarse de los montos originales y los abonos registrados, conservando un historial claro de los movimientos.

Al eliminar un abono también se elimina su transacción y se revierte el saldo de la cuenta. Al eliminar una deuda se eliminan sus abonos, pero se conservan las transacciones desvinculadas. Las transacciones asociadas a abonos no se pueden editar ni eliminar desde el módulo de transacciones.

Los recordatorios se calculan por deuda según sus días de antelación y el saldo pendiente. La notificación interna se crea con un barrido periódico, se deduplica por deuda y fecha de vencimiento y se puede marcar como leída. El correo es opcional y respeta el idioma y la zona horaria configurados.

**Estado:** funcionalidad implementada en backend y frontend. Cada entorno debe tener aplicadas las migraciones Prisma `0006`–`0009`.

### 2. Presupuestos

Definir límites de gasto por categoría y periodo, empezando por el presupuesto mensual.

- **MVP [x]:** presupuesto mensual por categoría con monto límite, umbral de aviso, comparación contra las transacciones y resumen de gastado, disponible y no presupuestado.
- **Avisos [x]:** destacar los presupuestos cerca del límite o excedidos en la página y en el dashboard.
- **Copia entre meses [x]:** copiar los presupuestos del mes anterior sin sobrescribir las categorías que ya existan.
- **Integración [x parcial]:** el resumen se calcula desde las transacciones y aparece en el dashboard.
- **Notificaciones [x]:** avisos en la campana y por correo al acercarse al umbral (`budget.nearLimit`) o superar el límite (`budget.exceeded`), con deduplicación por presupuesto, mes y nivel. Se evalúan al crear, editar, borrar o importar transacciones, al modificar presupuestos y en el barrido horario.
- **Pendiente [ ]:** bloque mensual dentro de reportes y enlaces desde un presupuesto a las transacciones filtradas por categoría y mes.
- **Más adelante [ ]:** presupuestos recurrentes, rollover de saldo y presupuestos globales.

**Estado:** MVP implementado en backend y frontend con la migración `0010`. La copia del mes anterior y las notificaciones de presupuesto están disponibles; reportes y enlaces a transacciones quedan para una siguiente entrega. Las notificaciones no requieren migración adicional: reutilizan la tabla `Notification`.

### 3. Metas de ahorro

Permitir que cada usuario defina objetivos de ahorro y siga su progreso.

- **MVP [x]:** nombre, monto objetivo, fecha opcional y aportes registrados.
- **Progreso [x]:** monto acumulado, porcentaje, faltante, resumen general y estado de cada meta.
- **Aportes [x]:** historial editable mediante altas y bajas de aportes, con nota y fecha.
- **Más adelante [ ]:** estimaciones de fecha de cumplimiento, integración con cuentas o presupuestos y avisos de metas cumplidas.

**Estado:** implementado en backend y frontend con las migraciones `0011` y `0012`. Los aportes se guardan por separado y el progreso se calcula siempre en centavos enteros; eliminar una meta elimina sus aportes.

### 4. Suscripciones y gastos recurrentes

Ayudar a controlar pagos regulares como datos móviles, internet, gimnasio u otros servicios.

- **MVP [x]:** registrar un gasto recurrente con monto, frecuencia, categoría y próxima fecha de cobro, con frecuencias semanal a anual.
- **Próximos cobros [x]:** listado ordenado por fecha, estado (hoy, próxima o vencida), costo estimado mensual y anual, y resumen en el dashboard.
- **Pausa [x]:** pausar y reanudar una suscripción sin perder su configuración; las pausadas no cuentan en las estimaciones.
- **Recordatorios [x]:** aviso interno y correo opcional con días de antelación configurados por suscripción, deduplicados por suscripción y fecha de cobro.
- **Más adelante [ ]:** evaluar sugerencias para detectar recurrencias a partir de transacciones existentes y permitir confirmarlas como recurrentes.

**Estado:** implementado en backend y frontend con la migración `0013`. No crea transacciones ni modifica saldos de cuentas; solo registra y da seguimiento a los cobros. Los recordatorios reutilizan la tabla `Notification`.

### 5. Comparador colaborativo de precios

Crear un catálogo compartido de productos, tiendas y precios aportados por los usuarios, junto con listas de compra personales para comparar dónde conviene comprar.

- **Base:** definir cómo identificar productos (marca, presentación y unidad de medida), tiendas y precios con fecha de actualización.
- **Colaboración:** permitir aportes de usuarios y diseñar mecanismos proporcionales para corregir datos desactualizados o duplicados.
- **Listas de compra:** cada usuario crea sus propias listas y consulta precios disponibles en distintas tiendas.
- **Comparación:** mostrar precios comparables —incluido el precio por unidad cuando corresponda— y el total estimado por tienda.
- **Más adelante:** evaluar historial de precios, avisos de cambios y funciones de ubicación si resultan necesarias.

El catálogo de productos y precios sería compartido entre usuarios; las listas de compra, en cambio, serían privadas de cada usuario. La validación y moderación de aportes deben definirse antes de abrir la contribución ampliamente.

## Iniciativas transversales

### Notificaciones y recordatorios

Centro de avisos dentro de la aplicación, con canales opcionales y reglas por tipo de evento. La primera entrega cubre los vencimientos de deudas; la infraestructura queda preparada para sumar otros recordatorios.

- **Centro de notificaciones [x]:** campana con contador de no leídas, listado, estado de lectura y acción para marcar todas como leídas.
- **Recordatorios de deudas [x]:** aviso interno y correo opcional según los días configurados en cada deuda.
- **Recordatorios de suscripciones [x]:** aviso interno y correo opcional con días de antelación por suscripción, deduplicado por suscripción y fecha de cobro.
- **Preferencias [x]:** activar o desactivar notificaciones internas y por correo, definir días por defecto, idioma de los correos y zona horaria.
- **Entrega de correo [x]:** envío con Resend cuando el servidor tiene credenciales; si no, el canal queda deshabilitado sin afectar las notificaciones internas.
- **Más adelante [ ]:** extender el centro a metas de ahorro y otros eventos; evaluar resúmenes periódicos, programación por franja horaria y notificaciones push.

Cada aviso se guarda por usuario y se deduplica por evento y fecha. Las consultas y el estado de lectura siempre se filtran por el usuario autenticado.

**Estado:** centro de notificaciones, recordatorios de deudas y recordatorios de suscripciones implementados en backend y frontend; requiere la migración `0009` para la tabla de avisos y la `0013` para las suscripciones.

### Identidad visual y rediseño de la interfaz

Dar a Jeseb Hub una identidad propia y menos genérica, inspirada en el Egipto antiguo y tomando como punto de partida el nuevo icono y la exploración visual hecha en Godot. La demo de Godot se usa como referencia conceptual, no como dependencia técnica; la implementación real se haría en el frontend web.

La visión busca personalidad sin caer en lo caricaturesco: una interfaz con dorado como color principal, textura de mesa de madera, detalles de papiro y cuero, y una mascota felina egipcia que acompañe al usuario. El resultado debe seguir sintiéndose ordenado, legible y confiable para gestionar dinero.

- **Identidad [ ]:** definir logo/icono, paleta, tipografía, radios, sombras, espaciado, texturas y tono visual; documentar tokens reutilizables.
- **Tema único [ ]:** reemplazar el selector claro/oscuro por un único tema cómodo de día y de noche, con contraste suficiente y sin depender del cambio manual.
- **Shell flotante [ ]:** retirar la barra lateral y la barra superior actuales; usar un panel flotante compacto en la esquina superior izquierda con accesos de iconos a notificaciones y perfil.
- **Mascota guía [ ]:** incorporar un gato egipcio como guía contextual que explique cómo crear una transacción, una cuenta o una deuda sin salir de la vista actual.
- **Gamificación ligera [ ]:** evaluar logros, progreso y pequeñas recompensas visuales sin distraer de las tareas financieras ni introducir patrones adictivos.
- **Escritorio de trabajo [ ]:** explorar una mesa de trabajo con ventanas o piezas movibles (por ejemplo, pergaminos para transacciones y bolsas de cuero para cuentas), con posiciones X/Y elegidas por el usuario y multitarea.
- **Pergaminos y objetos [ ]:** representar transacciones y otros elementos con piezas temáticas que se abran y cierren, manteniendo claridad, accesibilidad y buen rendimiento.
- **Responsive y accesibilidad [ ]:** definir una alternativa usable en móvil para la mesa de trabajo y revisar foco, contraste, lectores de pantalla y navegación por teclado.
- **Entrega incremental [ ]:** empezar por identidad + shell + tema + mascota base + dashboard, y después aplicar el rediseño por módulo para no bloquear funcionalidades nuevas.

#### Decisión abierta: SPA y nuevo frontend

Existe la posibilidad de crear un nuevo proyecto de frontend o migrar el actual a una SPA para sostener mejor la mesa de trabajo, la multitarea y las interacciones de la mascota. Todavía no está decidido.

- **Evaluar [ ]:** si conviene un frontend SPA independiente, una migración gradual o mantener Astro con islas más ricas.
- **Conservar [ ]:** el backend y sus contratos, el aislamiento de datos por usuario, la autenticación, la precisión monetaria y las traducciones inglés/español.
- **Evitar [ ]:** duplicar lógica de negocio o mantener dos frontends en producción durante más tiempo del necesario.

La demo de Godot no se integraría como motor de la aplicación; sirve para validar la dirección visual y la sensación de la mesa de trabajo.

**Estado:** idea validada; falta convertirla en referencias concretas, elegir el enfoque técnico y definir el alcance por fases.

## Por definir: gastos compartidos

La idea de repartir gastos y saldar balances entre varias personas queda fuera de las prioridades actuales. Su utilidad y el modelo de participación (por ejemplo, si todas las personas necesitan una cuenta) todavía no están claros. Se reconsiderará cuando haya suficiente uso y feedback para validar la necesidad y elegir un alcance adecuado.

## Criterios de implementación

- Mantener el aislamiento de los datos privados por usuario y no compartir información personal en el catálogo colaborativo.
- Conservar la precisión monetaria y las convenciones de fechas del proyecto.
- Añadir traducciones en inglés y español para las nuevas interfaces.
- Dividir cada iniciativa en entregas pequeñas y verificar su encaje con la arquitectura existente antes de implementarla.
- Las notificaciones deben estar siempre aisladas por usuario y no exponer datos de otros usuarios.
- El rediseño visual debe mantener accesibilidad, responsive y paridad entre inglés y español.
- El rediseño debe apoyarse en tokens y componentes compartidos para evitar estilos duplicados.

## Orden recomendado

Este orden es una recomendación de trabajo, no un compromiso de entrega:

1. **Presupuestos [x]:** MVP completado con página propia, resumen en dashboard, copia entre meses y notificaciones de límite.
2. **Cerrar la base de notificaciones [x parcial]:** canales globales de campana/correo y renderizado por tipo de aviso listos; queda evaluar recordatorios al crear o editar deudas.
3. **Fase 1 del rediseño [ ]:** identidad, tokens, tema único, shell flotante, mascota base y dashboard.
4. **Metas de ahorro [x]:** MVP completado con página propia, aportes e historial de progreso.
5. **Aplicar el rediseño por módulo [ ]:** cuentas, transacciones, categorías, deudas, presupuestos, metas de ahorro, reportes y perfil.
6. **Suscripciones y gastos recurrentes [x]**, con recordatorios en el centro de notificaciones.
7. **Comparador colaborativo de precios [ ].**
8. **Integraciones pendientes de presupuestos [ ]:** bloque mensual en reportes y enlaces a transacciones filtradas por presupuesto.

Con Metas de ahorro y Suscripciones completadas, se recomienda hacer la Fase 1 del rediseño antes de aplicar el rediseño por módulo y de avanzar con el comparador colaborativo. Las integraciones pendientes de presupuestos pueden intercalarse cuando se trabaje en reportes.

## Cómo mantener este roadmap

Actualizar este documento cuando cambien las prioridades o se valide una decisión de producto. Al iniciar una iniciativa, convertir su alcance en tareas concretas (por ejemplo, issues) y registrar aquí su estado general; evitar tratar las ideas futuras como compromisos de entrega.
