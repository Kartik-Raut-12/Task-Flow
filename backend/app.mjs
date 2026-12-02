import express from 'express';
import app from './dist/app.js';

// Keep a direct express import so Vercel's Express framework detector matches root app.mjs first.
if (typeof express !== 'function') {
  throw new Error('Express dependency is required');
}

export default app;
