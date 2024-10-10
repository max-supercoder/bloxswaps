'use client';

import { hydrate } from '@web/src/utls/hydrate';
import { useEffect } from 'react';

const ToastClient = () => {
    useEffect(() => {
        hydrate();
    }, []);

    return null;
};

export default ToastClient;
