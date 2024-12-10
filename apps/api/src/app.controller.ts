import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import * as cheerio from 'cheerio';

@Controller()
export class AppController {
    constructor(private readonly appService: AppService) { }

    @Get()
    getHello(): string {
        return this.appService.getHello();
    }

    @Get('/trustpilot')
    async getTrustpilot() {
        async function fetchScriptTag(url: string) {
            try {
                // Fetch the HTML content of the endpoint
                const response = await fetch(url);
                const htmlText = await response.text();

                // Load HTML with cheerio
                const $ = cheerio.load(htmlText);

                // Select the script tag with id="NEXT_DATA" and get its content
                const scriptTagContent = $('script#__NEXT_DATA__').html();
                return (
                    JSON.parse(scriptTagContent!).props.pageProps.businessUnit ||
                    null
                );
            } catch (error) {
                console.error('Error fetching or parsing HTML:', error);
                return null;
            }
        }
        //todo: replace with bloxswaps trustpilot
        const res = await fetchScriptTag(
            'https://www.trustpilot.com/review/bloxboom.com'
        );
        return res;
    }
}
