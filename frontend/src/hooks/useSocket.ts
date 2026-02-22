import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Ride } from '../types';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

let socketInstance: Socket | null = null;

const getSocket = () => {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 10000,
    });
    
    socketInstance.on('connect', () => {
      console.log('Socket connected');
    });
    
    socketInstance.on('disconnect', () => {
      console.log('Socket disconnected');
    });
  }
  return socketInstance;
};

export const useSocket = () => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    socketRef.current = getSocket();
    
    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);
    
    socketRef.current.on('connect', handleConnect);
    socketRef.current.on('disconnect', handleDisconnect);
    
    if (socketRef.current.connected) {
      setIsConnected(true);
    }

    return () => {
      socketRef.current?.off('connect', handleConnect);
      socketRef.current?.off('disconnect', handleDisconnect);
    };
  }, []);

  return { socket: socketRef.current, isConnected };
};

export const useRideUpdates = (rideId: string | null) => {
  const [ride, setRide] = useState<Ride | null>(null);
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket || !rideId) return;

    socket.emit('join:ride', rideId);

    socket.on('ride:update', (data: Ride | { data: Ride; rideId: string; status: string }) => {
      if ('data' in data && data.data) {
        setRide(data.data);
      } else {
        setRide(data as Ride);
      }
    });

    return () => {
      socket.emit('leave:ride', rideId);
      socket.off('ride:update');
    };
  }, [socket, rideId]);

  return { ride, setRide };
};

export const useDriverLocation = (driverId: string | null) => {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket || !driverId) return;

    socket.emit('join:driver', driverId);

    socket.on('driver:location:update', (data: { driverId: string; lat: number; lng: number }) => {
      if (data.driverId === driverId) {
        setLocation({ lat: data.lat, lng: data.lng });
      }
    });

    return () => {
      socket.off('driver:location:update');
    };
  }, [socket, driverId]);

  return { location, setLocation };
};
