
Feature: Event Registration

  Scenario: User successfully creates a new event registration
    Given User navigates to the Air Canada event registration page
    | url |
    | https://www.aircanada.com/ca/en/aco/home/plan/special-assistance/meetings-and-conventions.html#/ |

    When User clicks on the registration button and switches to the form tab

    And User fills contact and event details in the form
    | industry | title | firstName | lastName | email                       | address          | phonenumber | eventName         | city    |
    | Consulting| Mr   | John      | Smith    | karthikmanivel4@example.com | 123 Main Street  | 4165550123  | Annual Conference | Chennai |

    And User selects event dates and passenger count
    | startDate  | endDate    | passengers |
    | 2023-11-15 | 2023-11-18 | 10         |

    And User accepts the terms and confirms the registration
    Then User completes the registration and verifies the success message
 

 
