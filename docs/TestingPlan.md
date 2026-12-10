**Project Name:** PokeVerse - Pokemon Card Marketplace
**Version:** CSC 340 Final Iteration
**Date:** December 9, 2026
**Purpose:** Document test scenarios for PokeVerse Customer and Provider use cases and key non-functional requirements.

## Actors
- Provider P:
- Customer C:
- Service S:

## Use Cases
#### 1. Customer: US‑CUST‑001 — Register & manage profile
1. Customer C1 logs in for the first time and creates a profile.
2. C1 edits their profile to add preferences.
3. C1 exits.

#### 2. Customer: US-CUST-002 — Browse & search cards
1. Customer C1 opens Shop Cards and searches for a Pokémon product by name.
2. C1 filters cards by category and checks the results.
3. C1 searches for a name that does not exist.
- **Expected Outcome:** Matching cards appear, and a clear empty state appears when no products match.

#### 3. Customer: US-CUST-003 — Shopping cart & checkout
1. C1 adds an available card to their cart and updates its quantity.
2. C1 verifies the total and completes checkout.
- **Expected Outcome:** Cart totals are correct, and the order confirmation appears after purchase.

#### 4. Customer: US-CUST-004 — Order history
1. C1 opens the Orders page after checkout.
2. C1 expands an order to view product names, quantities, prices, and total.
- **Expected Outcome:** The purchased cards and amounts are displayed correctly.

#### 5. Customer: US-CUST-005 — Reviews & tutorial
1. C1 clicks Review on an order, selects a purchased card, and submits a rating and comment.
2. C1 attempts to review the same card again and opens the Tutorial page.
- **Expected Outcome:** The review is saved, duplicate reviews are prevented, and the Tutorial page loads.

#### 6. Provider: 
1.
2.

#### 7. Provider: 
1.
2.

## CROSS-CUTTING TEST SCENARIOS (Non-Functional Requirements)

### Performance Requirements

**Scenario P1: Discover page response time < 1.5 seconds**
- **Setup:** Server under typical load
- **Steps:**
  1. Measure response time for "Browse" page load with 5 active providers, 10+ services
  2. Repeat 10 times
- **Expected Outcome:** 95% of requests ≤ 1.5 seconds

**Scenario P2:**
- **Setup:** 
- **Steps:**
  1. x
  2. y
- **Expected Outcome:** 

### Security & Privacy Requirements

**Scenario S1:**
- **Setup:** 
- **Steps:**
  1. x
  2. y
- **Expected Outcome:** 

**Scenario S2:**
- **Setup:** 
- **Steps:**
  1. x
  2. y
- **Expected Outcome:**

### Usability Requirements

**Scenario U1:**
- **Setup:** 
- **Steps:**
  1. x
  2. y
- **Expected Outcome:** 

**Scenario U2:**
- **Setup:** 
- **Steps:**
  1. x
  2. y
- **Expected Outcome:** 