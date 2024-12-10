'use client';

import FrequentlyQuestions from '@web/src/components/faq/index';
import Features from '@web/src/components/features';
import Footer from '@web/src/components/Footer';
import Hero from '@web/src/components/landing/hero';
import MM2Place from '@web/src/components/mm2';
import React from 'react';


const Client = () => {

    return (
        <div className='pt-10'>
            <Hero />
            <Features />
            <MM2Place />
            <FrequentlyQuestions />
            <Footer />
        </div>
    );
};

export default Client;
