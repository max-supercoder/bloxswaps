'use client';

import { Button } from '@nextui-org/react';
import { useTheme } from 'next-themes';
import React from 'react';

function AboutPageClient() {
    const { theme, setTheme } = useTheme();

    const handleThemeToggle = () => {
        if (theme === 'dark' || theme === 'system') setTheme('light');
        else setTheme('dark');
    };
    return (
        <div className='flex justify-center flex-col max-w-[300px] mx-auto h-screen'>
            <h4 className='text-center'>A non translated about page</h4>
            <Button className='mt-2' onClick={handleThemeToggle}>
                Toggle theme
            </Button>
        </div>
    );
}

export default AboutPageClient;
