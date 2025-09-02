// Optional: configure or set up a testing framework before each test.
// If you delete this file, remove `setupFilesAfterEnv` from `jest.config.js`

// Used for __tests__/testing-library.js
// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'

// Fix browser environment for React DOM
Object.defineProperty(document.documentElement, 'style', {
  value: {},
  writable: true,
  enumerable: true,
  configurable: true
});

// Mock DOM methods for download functionality
const createMockElement = (tagName) => {
  const baseElement = {
    setAttribute: jest.fn(),
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    remove: jest.fn(),
    innerHTML: '',
    click: jest.fn(),
    href: '',
    download: '',
    style: {}
  };
  return baseElement;
};

// Store original methods
const originalCreateElement = document.createElement.bind(document);

// Mock createElement to return proper mock elements
document.createElement = jest.fn().mockImplementation((tagName) => {
  if (tagName === 'a') {
    return createMockElement(tagName);
  }
  // For other elements, use the original but ensure it has required properties
  const element = originalCreateElement(tagName);
  if (!element.style) {
    element.style = {};
  }
  return element;
});

// Ensure DOM container is available for React testing  
beforeEach(() => {
  // Clear any existing content and setup proper DOM
  document.body.innerHTML = '<div id="root"></div>';
});

// Mock Next.js globals for API routes
import { TextEncoder, TextDecoder } from 'util'

global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Mock Request/Response for Next.js API routes
Object.defineProperty(global, 'Request', {
  value: class Request {
    constructor(input, init = {}) {
      this._url = input
      this.method = init.method || 'GET'
      this.headers = new Headers(init.headers)
      this.body = init.body
    }
    
    get url() {
      return this._url
    }
    
    json() {
      if (this.body) {
        try {
          return Promise.resolve(typeof this.body === 'string' ? JSON.parse(this.body) : this.body)
        } catch (error) {
          return Promise.reject(new SyntaxError('Unexpected token in JSON at position 0'))
        }
      }
      return Promise.resolve({})
    }
    
    formData() {
      return Promise.resolve(new FormData())
    }
  },
  writable: true
})

Object.defineProperty(global, 'Response', {
  value: class Response {
    constructor(body, init = {}) {
      this.body = body
      this.status = init.status || 200
      this.headers = new Headers(init.headers)
      this.ok = this.status >= 200 && this.status < 300
    }
    
    json() {
      return Promise.resolve(typeof this.body === 'string' ? JSON.parse(this.body) : this.body)
    }
    
    static json(data, init = {}) {
      return new Response(JSON.stringify(data), {
        ...init,
        headers: {
          'content-type': 'application/json',
          ...init.headers
        }
      })
    }
  },
  writable: true
})

Object.defineProperty(global, 'Headers', {
  value: class Headers {
    constructor(init = {}) {
      this._headers = new Map()
      if (init) {
        if (init instanceof Headers || init instanceof global.Headers) {
          for (const [key, value] of init.entries()) {
            this._headers.set(key.toLowerCase(), value)
          }
        } else {
          Object.entries(init).forEach(([key, value]) => {
            this._headers.set(key.toLowerCase(), value)
          })
        }
      }
    }
    
    get(name) {
      return this._headers.get(name.toLowerCase())
    }
    
    set(name, value) {
      this._headers.set(name.toLowerCase(), value)
    }
    
    has(name) {
      return this._headers.has(name.toLowerCase())
    }
    
    delete(name) {
      this._headers.delete(name.toLowerCase())
    }
    
    entries() {
      return this._headers.entries()
    }
    
    keys() {
      return this._headers.keys()
    }
    
    values() {
      return this._headers.values()
    }
    
    forEach(callback, thisArg) {
      this._headers.forEach(callback, thisArg)
    }
    
    [Symbol.iterator]() {
      return this._headers.entries()
    }
  },
  writable: true
})

// Mock File API
Object.defineProperty(global, 'File', {
  value: class File {
    constructor(fileBits, fileName, options = {}) {
      this.name = fileName
      this.type = options.type || ''
      // Use provided size or calculate from content
      this.size = options.size !== undefined ? options.size : 
                  (fileBits[0] ? (typeof fileBits[0] === 'string' ? fileBits[0].length : fileBits[0].byteLength || 0) : 0)
      this._content = fileBits
    }
    
    arrayBuffer() {
      return Promise.resolve(new ArrayBuffer(this.size))
    }
  },
  writable: true
})

// Mock FormData API
Object.defineProperty(global, 'FormData', {
  value: class FormData {
    constructor() {
      this._data = new Map()
    }
    
    append(name, value, filename) {
      if (!this._data.has(name)) {
        this._data.set(name, [])
      }
      this._data.get(name).push(value)
    }
    
    get(name) {
      const values = this._data.get(name)
      return values && values.length > 0 ? values[0] : null
    }
    
    getAll(name) {
      return this._data.get(name) || []
    }
    
    has(name) {
      return this._data.has(name)
    }
    
    set(name, value) {
      this._data.set(name, [value])
    }
  },
  writable: true
})