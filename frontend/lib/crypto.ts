/**
 * End-to-End Encryption Library
 * Uses RSA-2048 for key exchange and AES-256-GCM for message encryption
 */

// Convert ArrayBuffer to Base64 string
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

// Convert Base64 string to ArrayBuffer
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

// Convert string to ArrayBuffer
function stringToArrayBuffer(str: string): ArrayBuffer {
  const encoder = new TextEncoder()
  return encoder.encode(str).buffer
}

// Convert ArrayBuffer to string
function arrayBufferToString(buffer: ArrayBuffer): string {
  const decoder = new TextDecoder()
  return decoder.decode(buffer)
}

// Convert PEM to ArrayBuffer (for importing keys)
function pemToArrayBuffer(pem: string, type: 'public' | 'private'): ArrayBuffer {
  const header = type === 'public' 
    ? '-----BEGIN PUBLIC KEY-----' 
    : '-----BEGIN PRIVATE KEY-----'
  const footer = type === 'public' 
    ? '-----END PUBLIC KEY-----' 
    : '-----END PRIVATE KEY-----'
  
  const pemContents = pem
    .replace(header, '')
    .replace(footer, '')
    .replace(/\s/g, '')
  
  return base64ToArrayBuffer(pemContents)
}

// Convert ArrayBuffer to PEM format
function arrayBufferToPem(buffer: ArrayBuffer, type: 'public' | 'private'): string {
  const base64 = arrayBufferToBase64(buffer)
  const header = type === 'public' 
    ? '-----BEGIN PUBLIC KEY-----' 
    : '-----BEGIN PRIVATE KEY-----'
  const footer = type === 'public' 
    ? '-----END PUBLIC KEY-----' 
    : '-----END PRIVATE KEY-----'
  
  // Split into 64-character lines
  const lines = base64.match(/.{1,64}/g) || []
  return `${header}\n${lines.join('\n')}\n${footer}`
}

/**
 * Generate a new RSA-2048 key pair
 */
export async function generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]), // 65537
      hash: 'SHA-256',
    },
    true, // extractable
    ['encrypt', 'decrypt']
  )

  // Export keys to PEM format
  const publicKeyBuffer = await crypto.subtle.exportKey('spki', keyPair.publicKey)
  const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)

  return {
    publicKey: arrayBufferToPem(publicKeyBuffer, 'public'),
    privateKey: arrayBufferToPem(privateKeyBuffer, 'private'),
  }
}

/**
 * Import a public key from PEM format
 */
async function importPublicKey(pem: string): Promise<CryptoKey> {
  const keyBuffer = pemToArrayBuffer(pem, 'public')
  
  return crypto.subtle.importKey(
    'spki',
    keyBuffer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256',
    },
    false,
    ['encrypt']
  )
}

/**
 * Import a private key from PEM format
 */
async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const keyBuffer = pemToArrayBuffer(pem, 'private')
  
  return crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256',
    },
    false,
    ['decrypt']
  )
}

/**
 * Generate a random AES-256 key
 */
async function generateAESKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true, // extractable (we need to encrypt it with RSA)
    ['encrypt', 'decrypt']
  )
}

/**
 * Encrypt a message for a recipient
 * 
 * @param message - Plain text message
 * @param recipientPublicKey - Recipient's RSA public key in PEM format
 * @returns Encrypted message data
 */
export async function encryptMessage(
  message: string,
  recipientPublicKey: string
): Promise<{
  encryptedContent: string
  encryptedKey: string
  iv: string
}> {
  // 1. Generate a random AES key for this message
  const aesKey = await generateAESKey()

  // 2. Generate a random IV (Initialization Vector)
  const iv = crypto.getRandomValues(new Uint8Array(12)) // 96 bits for GCM

  // 3. Encrypt the message with AES-GCM
  const messageBuffer = stringToArrayBuffer(message)
  const encryptedContentBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    aesKey,
    messageBuffer
  )

  // 4. Export the AES key (raw format)
  const aesKeyBuffer = await crypto.subtle.exportKey('raw', aesKey)

  // 5. Import recipient's public key
  const rsaPublicKey = await importPublicKey(recipientPublicKey)

  // 6. Encrypt the AES key with RSA-OAEP
  const encryptedKeyBuffer = await crypto.subtle.encrypt(
    {
      name: 'RSA-OAEP',
    },
    rsaPublicKey,
    aesKeyBuffer
  )

  // 7. Return all components as Base64 strings
  return {
    encryptedContent: arrayBufferToBase64(encryptedContentBuffer),
    encryptedKey: arrayBufferToBase64(encryptedKeyBuffer),
    iv: arrayBufferToBase64(iv.buffer),
  }
}

/**
 * Decrypt a received message
 * 
 * @param encryptedContent - AES-encrypted message (Base64)
 * @param encryptedKey - RSA-encrypted AES key (Base64)
 * @param iv - Initialization vector (Base64)
 * @param privateKey - Recipient's RSA private key in PEM format
 * @returns Decrypted plain text message
 */
export async function decryptMessage(
  encryptedContent: string,
  encryptedKey: string,
  iv: string,
  privateKey: string
): Promise<string> {
  // 1. Import the private key
  const rsaPrivateKey = await importPrivateKey(privateKey)

  // 2. Decrypt the AES key with RSA
  const encryptedKeyBuffer = base64ToArrayBuffer(encryptedKey)
  const aesKeyBuffer = await crypto.subtle.decrypt(
    {
      name: 'RSA-OAEP',
    },
    rsaPrivateKey,
    encryptedKeyBuffer
  )

  // 3. Import the decrypted AES key
  const aesKey = await crypto.subtle.importKey(
    'raw',
    aesKeyBuffer,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['decrypt']
  )

  // 4. Decrypt the message with AES-GCM
  const ivBuffer = base64ToArrayBuffer(iv)
  const encryptedContentBuffer = base64ToArrayBuffer(encryptedContent)
  
  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBuffer,
    },
    aesKey,
    encryptedContentBuffer
  )

  // 5. Convert back to string
  return arrayBufferToString(decryptedBuffer)
}

/**
 * Encrypt the private key for storage (using server's master key)
 * This is done server-side in Next.js API routes
 */
export async function encryptPrivateKey(privateKey: string, masterKey: string): Promise<string> {
  // Derive a key from the master key
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(masterKey),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )

  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv },
    derivedKey,
    encoder.encode(privateKey)
  )

  // Combine salt + iv + encrypted data
  const combined = new Uint8Array(salt.length + iv.length + encryptedBuffer.byteLength)
  combined.set(salt, 0)
  combined.set(iv, salt.length)
  combined.set(new Uint8Array(encryptedBuffer), salt.length + iv.length)

  return arrayBufferToBase64(combined.buffer)
}

/**
 * Decrypt the private key (using server's master key)
 * This is done server-side in Next.js API routes
 */
export async function decryptPrivateKey(encryptedPrivateKey: string, masterKey: string): Promise<string> {
  const combined = new Uint8Array(base64ToArrayBuffer(encryptedPrivateKey))
  
  // Extract salt, iv, and encrypted data
  const salt = combined.slice(0, 16)
  const iv = combined.slice(16, 28)
  const encryptedData = combined.slice(28)

  // Derive the key
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(masterKey),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  )

  // Decrypt
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv },
    derivedKey,
    encryptedData
  )

  const decoder = new TextDecoder()
  return decoder.decode(decryptedBuffer)
}
