import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Floor } from '../../components/Floor.jsx';
import { TakeOrder } from './TakeOrder.jsx';
export function WaiterFloor(p) {
    const [booking, setBooking] = useState(null);
    return booking ? <TakeOrder key={booking} {...p} booking={booking} back={() => setBooking(null)}/> : <Floor {...p} onSelect={setBooking}/>;
}
