import React, { useState, useEffect, useRef, useCallback } from 'react';
import { label } from '../utils/format.js';
export function Field({ name, title, type = 'text', ...props }) {
    return <label>
    {title || name}
    <input name={name} type={type} required {...props}/>
    </label>;
}
