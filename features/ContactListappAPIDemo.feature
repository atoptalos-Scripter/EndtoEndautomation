Feature: Contact List app - API vs UI validation

  Scenario: Positive scenario - Verify contacts from UI match API response
  Given User navigates to ContactList  website and does login

    When User extracts the contact information from the UI

    And User fetches the contact information from the API

    Then User compares the UI table with the complete API response
