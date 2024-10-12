'use client';

import FrequentlyQuestions from '@web/src/components/faq/index';
import Features from '@web/src/components/features';
import Hero from '@web/src/components/landing/hero';
import React from 'react';


const Client = () => {

    return (
        <div className='pt-10'>
            <Hero />
            <Features />
            <FrequentlyQuestions />
        </div>
    );
};

export default Client;
