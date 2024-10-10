import { render, screen } from '@testing-library/react';
import AboutPage from '@web/src/app/(non-translated)/about/page';
describe('AboutPage', () => {
    it('renders the Components', () => {
        render(<AboutPage />);

        const heading = screen.getByText(/About/i);

        expect(heading).toBeDefined();
    });
});
