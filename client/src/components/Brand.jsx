import React from 'react';
import { FiZap } from 'react-icons/fi';

export default function Brand({ className = '' }) {
  return (
    <div className={`si-brand ${className}`}>
      <span className="si-brand-mark"><FiZap /></span>
      PowerGrid
    </div>
  );
}
