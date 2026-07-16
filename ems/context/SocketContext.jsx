"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { SERVER_BASE_URL } from '../config/apiConfig';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
    const { user } = useAuth();
    const [socket, setSocket] = useState(null);

    useEffect(() => {
        if (user && user._id) {
            const socketInstance = io(SERVER_BASE_URL, {
                query: {
                    userId: user._id,
                    role: user.role
                },
                transports: ['websocket'],
                reconnection: true
            });

            socketInstance.on('connect', () => {
                console.log('Connected to Socket.io');
            });

            socketInstance.on('disconnect', () => {
                console.log('Disconnected from Socket.io');
            });

            setSocket(socketInstance);

            return () => {
                socketInstance.disconnect();
            };
        } else {
            if (socket) {
                socket.disconnect();
                setSocket(null);
            }
        }
    }, [user]);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    );
};
