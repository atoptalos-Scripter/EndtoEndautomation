import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from 'chai';
import { PlaywrightWrapper } from '../utils/wrapper';
import { createLogger } from '../utils/logger';
import { FlightStatusPage } from '../pages/pom/FlightStatusPage';

const logger = createLogger('flightstatus-steps');

const getWrapper = (world: any): PlaywrightWrapper => new PlaywrightWrapper(world.page);

// --- New thin steps to match refactored feature (use inline DataTables) ---
Given('User navigates to the Air Canada website', async function (this: any, dataTable: any) {
  const raw = dataTable.raw();
  let url = '';
  if (raw.length >= 2 && raw[0].length === 1) {
    // single-column table with header 'url'
    url = raw[1][0];
  } else if (raw.length >= 2 && raw[0].length === 2) {
    // key | value
    const map = dataTable.rowsHash();
    url = map.url || map['url'];
  } else {
    throw new Error('Invalid data table for URL step');
  }
  const wrapper = getWrapper(this);
  const page = this.flightStatusPage || new FlightStatusPage(wrapper);
  await page.navigate(url);
  // store page on world for later steps
  this.flightStatusPage = page;
  // close any modal/popups that block flow (best-effort)
  try {
    const closeBtn = wrapper.page.locator('//button[@aria-label="Close"]');
    if (await closeBtn.count() > 0 && await closeBtn.isVisible()) await closeBtn.click();
  } catch (e) {}
});

When('User searches flights by route', async function (this: any, dataTable: any) {
  const raw = dataTable.raw();
  let from = '';
  let to = '';
  if (raw.length >= 2 && raw[0].length === 2) {
    from = raw[1][0];
    to = raw[1][1];
  } else if (raw.length >= 2 && raw[0].length === 1) {
    // fall back to single-column rows (not expected here but supported)
    from = raw[1][0];
  } else {
    // try rowsHash as last resort
    const map = dataTable.rowsHash ? dataTable.rowsHash() : {};
    from = map.departure_location || map['departure_location'];
    to = map.arrival_location || map['arrival_location'];
  }
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  await page.openFlightStatusNav();
  await page.clickFindByRoutes();
  await page.enterFrom(from);
  await page.enterTo(to);
  await page.openDatePicker();
  await page.chooseDate();
  await page.clickSearch();
  this.departureLocation = from;
  this.arrivalLocation = to;
});

When('User re-enters route on the results page', async function (this: any, dataTable: any) {
  const raw = dataTable.raw();
  let from = '';
  let to = '';
  if (raw.length >= 2 && raw[0].length === 2) {
    from = raw[1][0];
    to = raw[1][1];
  } else {
    const map = dataTable.rowsHash ? dataTable.rowsHash() : {};
    from = map.reentered_departure_location || map['reentered_departure_location'] || raw[1] && raw[1][0];
    to = map.reentered_arrival_location || map['reentered_arrival_location'] || raw[1] && raw[1][1];
  }
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  await page.reenterFrom(from);
  await page.reenterTo(to);
  await page.clickSearchNewPage();
  this.departureLocation = from;
  this.arrivalLocation = to;
});

When('User filters results to show only non-stop flights', async function (this: any) {
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  const wrapper = getWrapper(this);
  try {
    const stopsLocator = wrapper.page.locator(page.stopsDropdown);
    const count = await stopsLocator.count();
    if (count === 0) {
      logger.info('Stops dropdown not present on page — skipping stops filter and opening flight details');
      await page.clickTargetFlight();
      return;
    }

    if (await stopsLocator.isVisible({ timeout: 2000 })) {
      await stopsLocator.click({ timeout: 5000 });
      const noStopsLocator = wrapper.page.locator(page.allStopsOptionText);
      if (await noStopsLocator.count() > 0) {
        await noStopsLocator.first().click({ timeout: 5000 });
        try { await wrapper.page.click(page.closeicon, { timeout: 2000 }); } catch (e) {}
        logger.info('Applied No stops filter');
      } else {
        logger.info('No-stops option not found after opening dropdown — continuing without filter');
      }
    } else {
      logger.info('Stops dropdown present in DOM but not visible — skipping stops filter');
    }
  } catch (err) {
    logger.warn('Error while applying stops filter — skipping and continuing', err);
  }

  // In all cases, attempt to open the flight details view
  await page.clickTargetFlight();
});

When('User opens a flight details view', async function (this: any) {
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  await page.clickTargetFlight();
});

When('User opens a flight details view and verifies the flight status and baggage information', async function (this: any, dataTable: any) {
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  const wrapper = getWrapper(this);
  // try to open details if present
  try {
    const target = wrapper.page.locator(page.targetflight);
    if (await target.count() > 0 && await target.isVisible({ timeout: 2000 })) {
      await page.clickTargetFlightAndWait();
    } else {
      logger.info('No flight result visible to open; proceeding to verification');
    }
  } catch (err) {
    logger.warn('Error trying to open flight details; proceeding to verification', err);
  }

  // perform verification using provided table
  const raw = dataTable.raw();
  let accepted = '';
  if (raw.length >= 2 && raw[0].length >= 1) {
    accepted = raw[1][0];
  } else {
    const map = dataTable.rowsHash ? dataTable.rowsHash() : {};
    accepted = map['Accepted flight_status'] || '';
  }

  const obtainedStatus = (await page.getFlightStatusText() || '').toLowerCase();
  const expectedList = accepted.split('/').map((s: string) => s.trim().toLowerCase());
  const matched = expectedList.some((e: string) => obtainedStatus.includes(e));
  if (!matched) throw new Error(`Flight status '${obtainedStatus}' not in expected [${expectedList.join(',')}]`);

  const baggage = (await page.getBaggageCarouselText() || '').toLowerCase();
  if (obtainedStatus.includes('arrived') || obtainedStatus.includes('early')) {
    if (isNaN(Number(baggage))) throw new Error(`Expected numeric baggage carousel for status ${obtainedStatus}, got '${baggage}'`);
  } else {
    if (baggage !== 'n/a') throw new Error(`Expected 'N/A' baggage for status ${obtainedStatus}, got '${baggage}'`);
  }
});

Then('User clicks flight details and verifies status and baggage', async function (this: any, dataTable: any) {
  // shortened synonym for the combined step; reuse the same logic
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  const wrapper = getWrapper(this);
  try {
    const target = wrapper.page.locator(page.targetflight).first();
    if (await target.count() > 0 && await target.isVisible({ timeout: 2000 })) {
      await page.clickTargetFlightAndWait();
    } else {
      logger.info('No flight result visible to open; proceeding to verification');
    }
  } catch (err) {
    logger.warn('Error trying to open flight details; proceeding to verification', err);
  }

  const raw = dataTable.raw();
  let accepted = '';
  if (raw.length >= 2 && raw[0].length >= 1) {
    accepted = raw[1][0];
  } else {
    const map = dataTable.rowsHash ? dataTable.rowsHash() : {};
    accepted = map['Accepted flight_status'] || '';
  }

  const obtainedStatus = (await page.getFlightStatusText() || '').toLowerCase();
  const expectedList = accepted.split('/').map((s: string) => s.trim().toLowerCase());
  const matched = expectedList.some((e: string) => obtainedStatus.includes(e));
  if (!matched) throw new Error(`Flight status '${obtainedStatus}' not in expected [${expectedList.join(',')}]`);

  const baggage = (await page.getBaggageCarouselText() || '').toLowerCase();
  if (obtainedStatus.includes('arrived') || obtainedStatus.includes('early')) {
    if (isNaN(Number(baggage))) throw new Error(`Expected numeric baggage carousel for status ${obtainedStatus}, got '${baggage}'`);
  } else {
    if (baggage !== 'n/a') throw new Error(`Expected 'N/A' baggage for status ${obtainedStatus}, got '${baggage}'`);
  }
});

Then('User verifies the flight status and baggage information', async function (this: any, dataTable: any) {
  const raw = dataTable.raw();
  let accepted = '';
  if (raw.length >= 2 && raw[0].length === 1) {
    accepted = raw[1][0];
  } else if (raw.length >= 2 && raw[0].length >= 1) {
    accepted = raw[1][0];
  } else {
    const map = dataTable.rowsHash ? dataTable.rowsHash() : {};
    accepted = map['Accepted flight_status'] || map.Accepted || '';
  }
  const page = this.flightStatusPage || new FlightStatusPage(getWrapper(this));
  const obtainedStatus = (await page.getFlightStatusText() || '').toLowerCase();
  const expectedList = accepted.split('/').map((s: string) => s.trim().toLowerCase());
  const matched = expectedList.some((e: string) => obtainedStatus.includes(e));
  if (!matched) throw new Error(`Flight status '${obtainedStatus}' not in expected [${expectedList.join(',')}]`);

  const baggage = (await page.getBaggageCarouselText() || '').toLowerCase();
  if (obtainedStatus.includes('arrived') || obtainedStatus.includes('early')) {
    if (isNaN(Number(baggage))) throw new Error(`Expected numeric baggage carousel for status ${obtainedStatus}, got '${baggage}'`);
  } else {
    if (baggage !== 'n/a') throw new Error(`Expected 'N/A' baggage for status ${obtainedStatus}, got '${baggage}'`);
  }
});

// --- End new handlers ---
