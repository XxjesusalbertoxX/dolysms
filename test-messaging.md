# Plan de Pruebas - Sistema de Mensajería Encriptada

## Cambios Implementados

### 1. Store (chat-store.ts)
- ✅ Añadido `decryptingIds` Set para prevenir desencriptaciones duplicadas
- ✅ Añadidas acciones `startDecrypting` y `finishDecrypting`
- ✅ Añadida acción `replaceTempMessage` para reconciliar mensajes optimistas
- ✅ Sanitización en `setMessages`: todos los mensajes cargados tienen `content: undefined` inicial
- ✅ Sanitización en `addMessage`: previene que `content === encryptedContent`
- ✅ Guard en `updateMessage`: no sobrescribe `content` si ya existe

### 2. Hooks de Encriptación (use-encryption.ts)
- ✅ Usa `decryptingIds` para prevenir desencriptaciones concurrentes
- ✅ Marca mensajes con `startDecrypting` antes de procesar
- ✅ Limpia con `finishDecrypting` después (en finally)

### 3. Socket Handler (use-socket.ts)
- ✅ Reconcilia mensajes temporales cuando llega confirmación del servidor
- ✅ Busca mensaje temp por `senderId` + timestamp cercano (5 segundos)
- ✅ Preserva `content` del mensaje temp al reemplazar con el real
- ✅ Desencripta antes de añadir al store (para mensajes entrantes)

### 4. Envío Optimista (message-input.tsx)
- ✅ Crea mensaje temporal con ID negativo (`-Date.now()`)
- ✅ Incluye `content` (plaintext) en el mensaje temporal
- ✅ Añade al store inmediatamente (UX instantánea)
- ✅ Envía por socket después

### 5. UI (message-bubble.tsx)
- ✅ Spinner animado mientras `content === undefined`
- ✅ Nunca muestra `encryptedContent` crudo
- ✅ Muestra texto de error si desencriptación falla

## Casos de Prueba

### TEST 1: Envío de Mensaje (Usuario A)
**Objetivo**: Verificar que el remitente ve su mensaje inmediatamente sin "Decrypting..."

**Pasos**:
1. Abrir navegador → http://localhost:3000
2. Hacer login como Usuario A
3. Abrir conversación existente (o crear nueva)
4. Escribir mensaje: "Hola, esto es una prueba"
5. Enviar

**Resultado Esperado**:
- ✅ Mensaje aparece INMEDIATAMENTE con el texto en claro
- ✅ NO muestra "Decrypting..." ni spinner
- ✅ Inicialmente muestra check simple (sent)
- ✅ Después de ~1 seg muestra doble check (delivered)
- ✅ NO hay parpadeo ni cambio de contenido

**Verificación en DevTools Console**:
```
[MessageInput] Created optimistic message: { id: -1737..., content: "Hola..." }
[Socket] Received message:new confirmation: { id: 123, ... }
[Socket] Replacing temp message -1737... with real id 123
```

---

### TEST 2: Recepción de Mensaje (Usuario B)
**Objetivo**: Verificar que el receptor ve el mensaje desencriptado sin ver ciphertext

**Pasos**:
1. Abrir SEGUNDA ventana/navegador → http://localhost:3000
2. Hacer login como Usuario B
3. Abrir la misma conversación
4. Usuario A envía mensaje desde ventana 1
5. Observar en ventana de Usuario B

**Resultado Esperado**:
- ✅ Puede mostrar spinner brevemente (<500ms) mientras desencripta
- ✅ Luego muestra el texto en claro
- ✅ NUNCA muestra el texto encriptado base64
- ✅ NO hay parpadeo entre estados

**Verificación en DevTools Console**:
```
[Socket] Received message:new from other user
[Socket] Decrypting message 123...
[Socket] Decrypted successfully, adding to store
```

---

### TEST 3: Carga de Historial
**Objetivo**: Verificar que mensajes cargados desde API se desencriptan correctamente

**Pasos**:
1. Cerrar conversación y volver a abrirla (o recargar página)
2. La página carga mensajes desde `/api/conversations/:id/messages`

**Resultado Esperado**:
- ✅ Mensajes del usuario actual: pueden quedar como "Decrypting..." (no podemos desencriptarlos)
- ✅ Mensajes recibidos: muestran spinner brevemente, luego texto claro
- ✅ NO hay parpadeo masivo entre ciphertext y plaintext
- ✅ Desencriptación ocurre una sola vez por mensaje

**Verificación en DevTools Console**:
```
[Store] setMessages: sanitized 10 messages (all content: undefined)
[Encryption] decryptConversationMessages: processing 5 messages
[Encryption] startDecrypting(42)
[Encryption] finishDecrypting(42)
NO debe haber mensajes duplicados de "startDecrypting" para el mismo ID
```

---

### TEST 4: Mensajes Propios en Historial
**Objetivo**: Verificar el comportamiento de mensajes que enviamos nosotros

**Nota**: Los mensajes propios están encriptados con la clave pública del receptor, por lo que NO podemos desencriptarlos con nuestra clave privada.

**Resultado Esperado**:
- ✅ Mensajes nuevos (enviados en esta sesión): muestran plaintext (optimista)
- ✅ Mensajes antiguos (cargados de API): pueden quedar con spinner "Decrypting..." o marcados como "No disponible"
- ⚠️ Esto es una limitación del diseño actual (solución futura: doble encriptación)

---

### TEST 5: Múltiples Mensajes Rápidos
**Objetivo**: Verificar que no hay condiciones de carrera

**Pasos**:
1. Usuario A envía 5 mensajes seguidos rápidamente
2. Usuario B observa

**Resultado Esperado**:
- ✅ Usuario A: todos los mensajes aparecen instantáneamente
- ✅ Usuario B: todos se desencriptan correctamente
- ✅ NO hay duplicados
- ✅ NO hay mensajes que queden atascados en "Decrypting..."
- ✅ Guard `decryptingIds` previene desencriptaciones múltiples

---

## Cómo Ejecutar las Pruebas

### Opción 1: Prueba Manual (Recomendado)
1. Abrir dos navegadores (Chrome + Firefox) o dos ventanas privadas
2. Crear dos usuarios diferentes
3. Seguir los pasos de cada test
4. Abrir DevTools Console en ambas ventanas
5. Verificar logs y comportamiento visual

### Opción 2: Crear Usuarios de Prueba
```bash
# En una terminal, crear usuarios de prueba
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test1@example.com",
    "password": "Test1234!",
    "fullName": "Test User 1"
  }'

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test2@example.com",
    "password": "Test1234!",
    "fullName": "Test User 2"
  }'
```

### Opción 3: Logs en Tiempo Real
```bash
# Terminal 1: Frontend logs
docker logs -f dolysms-frontend

# Terminal 2: Backend logs
docker logs -f dolysms-backend
```

---

## Checklist de Verificación

### Comportamiento Visual
- [ ] Mensajes enviados aparecen instantáneamente (sin spinner)
- [ ] Mensajes recibidos pueden mostrar spinner <500ms
- [ ] NUNCA se ve texto encriptado base64 en la UI
- [ ] NO hay parpadeo entre estados
- [ ] Spinner es suave y profesional (Loader2 de lucide)

### Comportamiento Técnico
- [ ] No hay mensajes duplicados en el store
- [ ] Guard `decryptingIds` funciona (no logs duplicados)
- [ ] Reconciliación de mensajes temporales funciona
- [ ] `replaceTempMessage` preserva el content plaintext
- [ ] `updateMessage` no sobrescribe content existente

### Logs Esperados (DevTools Console)
- [ ] NO hay errores de React/Zustand
- [ ] NO hay errores de desencriptación (excepto mensajes propios antiguos)
- [ ] NO hay warnings de "Can't perform state update on unmounted component"
- [ ] Logs de socket muestran flow correcto

---

## Problemas Conocidos y Soluciones

### Problema 1: Mensajes propios antiguos quedan en "Decrypting..."
**Causa**: Están encriptados con clave pública del destinatario
**Solución futura**: Implementar doble encriptación o almacenar plaintext del remitente
**Workaround**: Marcar como "Mensaje enviado" en lugar de intentar desencriptar

### Problema 2: Latencia en desencriptación
**Causa**: Web Crypto API puede ser lenta con claves RSA grandes
**Solución futura**: Migrar a Web Workers para no bloquear UI
**Workaround**: El spinner maneja la UX mientras tanto

---

## Métricas de Éxito

✅ **Test exitoso** si:
1. Remitente ve texto inmediatamente (0ms)
2. Receptor ve texto en <500ms
3. Cero parpadeos entre ciphertext/plaintext
4. Cero mensajes duplicados
5. Cero errores en console

⚠️ **Revisar** si:
1. Spinner dura >1 segundo (investigar crypto performance)
2. Hay warnings en console (memory leaks?)
3. Mensajes se pierden (verificar socket/backend)

❌ **Fallo** si:
1. Se ve texto encriptado base64 en UI
2. Mensajes enviados quedan en "Decrypting..."
3. Hay parpadeo constante
4. Console muestra errores de desencriptación

---

## Próximos Pasos (Después de Validar)

1. [ ] Remover logs temporales de debug (si añadimos alguno)
2. [ ] Considerar añadir loading skeleton más elaborado
3. [ ] Implementar retry logic para desencriptación fallida
4. [ ] Añadir telemetría para medir tiempos de desencriptación
5. [ ] Evaluar Web Workers para crypto pesado
6. [ ] Revertir CORS permisivo antes de producción
