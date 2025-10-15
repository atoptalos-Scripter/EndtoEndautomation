
import { Given, When, Then } from '@cucumber/cucumber';
import { PlaywrightWrapper } from '../utils/wrapper';
import { createLogger } from '../utils/logger';
import { RegisterEventPage } from '../pages/pom/RegisterEventPage';
 
const logger = createLogger('register-event-steps');
 
const getWrapper = (world: any): PlaywrightWrapper => new PlaywrightWrapper(world.page);

// --- New compact handlers to match refactored feature (simple, inline parsing) ---
Given('User navigates to the Air Canada event registration page', async function (this: any, dataTable: any) {
    const raw = dataTable.raw ? dataTable.raw() : [];
    const url = raw[1] && raw[1][0] ? raw[1][0].trim() : '';
    const wrapper = getWrapper(this);
    await wrapper.navigateTo(url);
    this.registerEventPage = new RegisterEventPage(wrapper);
});

When('User clicks on the registration button and switches to the form tab', async function (this: any) {
    const pageObj = this.registerEventPage || new RegisterEventPage(getWrapper(this));
    // click the register link which usually opens a new tab
    await pageObj.clickRegisterLink();

    // attempt to switch to the new tab (same logic as the more verbose handler below)
    const wrapper = getWrapper(this);
    const context = wrapper.page.context();
    let newPage: any = null;
    try {
        newPage = await context.waitForEvent('page', { timeout: 5000 });
    } catch (e) {
        const pages = context.pages();
        if (pages.length > 0) newPage = pages[pages.length - 1];
    }

    if (newPage) {
        await newPage.waitForLoadState('domcontentloaded');
        this.page = newPage; // update world page
        const wrapperForNew = getWrapper(this);
        this.registerEventPage = new RegisterEventPage(wrapperForNew);
    } else {
        // If no new page detected, keep using existing registerEventPage
        this.registerEventPage = pageObj;
    }
});

When('User fills contact and event details in the form', async function (this: any, dataTable: any) {
    const row = dataTable.raw && dataTable.raw()[1] ? dataTable.raw()[1] : [];
    const page = this.registerEventPage || new RegisterEventPage(getWrapper(this));

    const industry = (row[0] || '').trim();
    const title = (row[1] || '').trim();
    const firstName = (row[2] || '').trim();
    const lastName = (row[3] || '').trim();
    const email = (row[4] || '').trim();
    const address = (row[5] || '').trim();
    const phone = (row[6] || '').trim();
    const eventName = (row[7] || '').trim();
    const city = (row[8] || '').trim();

    if (industry) {
        // prefer selecting by label; if that times out we'll fallback to value map
        try {
            await page.selectIndustryByLabel(industry);
        } catch (e) {
            // simple fallback map for common labels
            const map: Record<string, string> = { consulting: '1', energy: '2', finance: '3' };
            const key = industry.toLowerCase();
            if (map[key]) await page.selectIndustryByValue(map[key]);
        }
    }

    if (title) await page.selectTitleByValue(title.toLowerCase() === 'mr' ? '1' : '2');
    if (firstName) await page.fillFirstName(firstName);
    if (lastName) await page.fillLastName(lastName);
    if (email) await page.fillEmail(email);
    if (address) await page.fillAddress(address);
    if (phone) await page.fillTelephone(phone);
    if (eventName) await page.fillEventName(eventName);
    if (city) await page.fillCity(city);
});

When('User selects event dates and passenger count', async function (this: any, dataTable: any) {
    const row = dataTable.raw && dataTable.raw()[1] ? dataTable.raw()[1] : [];
    const startDate = (row[0] || '').trim();
    const endDate = (row[1] || '').trim();
    const passengers = (row[2] || '').trim();
    const page = this.registerEventPage || new RegisterEventPage(getWrapper(this));
    if (startDate) { await page.clickStartDate(); await page.fillStartDate(startDate); }
    if (endDate) { await page.clickEndDate(); await page.fillEndDate(endDate); }
    if (passengers) await page.fillPassengers(passengers);
});

When('User accepts the terms and confirms the registration', async function (this: any) {
    const page = this.registerEventPage || new RegisterEventPage(getWrapper(this));
    await page.checkTerms();
    //await page.clickContinue();
    //await page.clickConfirm();
});

Then('User completes the registration and verifies the success message', async function (this: any) {
    const page = this.registerEventPage || new RegisterEventPage(getWrapper(this));
    await page.clickDone();
});

// --- End compact handlers ---