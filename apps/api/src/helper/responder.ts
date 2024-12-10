import { v4 as uuidv4 } from 'uuid';
import { errorChecker } from './errorChecker';
import { HttpException } from '@nestjs/common';

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface data {}

export interface response {
    code: number;
    status: string;
    eventID: string;
    message: string;
    data?: data;
    timeStamp: Date;
}

export async function respond(
    eventID: string,
    status: string,
    message: string,
    code: number
): Promise<response> {
    const resp: response = {
        code: code,
        status: status,
        eventID: eventID,
        message: message,
        timeStamp: new Date(),
    };

    return resp;
}

export async function respondData(
    eventID: string,
    status: string,
    message: string,
    respData: data,
    code: number
): Promise<response> {
    const resp: response = {
        code: code,
        status: status,
        eventID: eventID,
        message: message,
        data: respData,
        timeStamp: new Date(),
    };

    return resp;
}

export const handleSendFallbackError = async (
    e: any,
    message: string
): Promise<any> => {
    const error = await errorChecker(e);
    error.message = message;
    // const resp = await respond(
    //     uuidv4(),
    //     'error',
    //     error.message + ' Please contact Support to resolve the issue!',
    //     500
    // );
    // throw resp;
    throw new HttpException(
        error.message + ' Please contact Support to resolve the issue!',
        500
    );
};

export const handleSendError = async (
    e: any,
    message: string,
    code?: number
): Promise<any> => {
    const error = await errorChecker(e);
    error.message = message;
    // const resp = await respond(uuidv4(), 'error', error.message, code || 500);
    // throw resp;

    throw new HttpException(error.message, code ?? 500);
};

export const handleSendNotFound = async (
    message: string
): Promise<response> => {
    // const resp = await respond(uuidv4(), 'error', message, 404);
    throw new HttpException(message, 404);

    // throw resp;
};

export const handleSendWrittenData = async (
    message: string,
    data: any
): Promise<any> => {
    const resp = await respondData(uuidv4(), 'success', message, data, 201);
    return resp;
};

export const handleSendData = async (
    message: string,
    data: any
): Promise<any> => {
    const resp = await respondData(uuidv4(), 'success', message, data, 200);
    return resp;
};
