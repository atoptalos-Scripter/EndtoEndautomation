Feature: Flight status — Search by route and verify details

  
  Scenario: Positive scenario — Search by route and validate flight details
    Given User navigates to the Air Canada website
    | url |
    | https://www.aircanada.com/home/ca/en/aco/flight-status |

    When User searches flights by route
    | departure_location | arrival_location |
    | YYZ                | YUL              |

    And User re-enters route on the results page
    | reentered_departure_location | reentered_arrival_location |
    | YUL                         | CNF                         |

    And User filters results to show only non-stop flights
  

    Then User clicks flight details and verifies status and baggage
      | Accepted flight_status |
      | On time/Early/Delayed/Cancelled/Scheduled |