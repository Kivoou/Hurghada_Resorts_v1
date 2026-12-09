import ResortCore
import XCTest

/// Search, filters, save, compare and insights journeys (plan §10.2 J2–J5, J14) on filtered launches.
@MainActor
final class DecideJourneyTests: XCTestCase {
    override func setUp() async throws {
        continueAfterFailure = false
    }

    /// J2: natural-language search turns understood phrases into removable filters.
    func testSearchTokens() throws {
        let robot = AppRobot.launch()
        _ = robot.firstRow(timeout: 20)
        let tab = robot.app.tabBars.buttons["Search"].firstMatch
        XCTAssertTrue(tab.waitForExistence(timeout: 8), "Search tab button missing")
        tab.tap()
        let field = robot.app.searchFields.firstMatch
        guard field.waitForExistence(timeout: 8) else {
            robot.screenshot("08-search-no-field", in: self)
            return XCTFail("search field missing after selecting the Search tab")
        }
        field.tap()
        field.typeText("family reef makadi cheap\n")
        let families = robot.app.buttons["Families"].firstMatch
        guard families.waitForExistence(timeout: 8) else {
            robot.screenshot("08-search-no-chip", in: self)
            return XCTFail("understood phrase did not become a filter")
        }
        // The typed text was lowercase "makadi": the label "Makadi Bay" exists only if it was understood (as a token
        // in the search field or a chip in the pinned filter bar, whichever element type iOS exposes).
        XCTAssertTrue(robot.app.descendants(matching: .any)["Makadi Bay"].firstMatch.waitForExistence(timeout: 5), "zone filter missing")
        robot.screenshot("08-search-tokens", in: self)
    }

    /// J3: a filter chip shows its live count; "Show N resorts" applies it.
    func testFiltersShowLiveCounts() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=Makadi+Bay"])
        _ = robot.firstRow()
        robot.app.buttons[AccessibilityID.filterButton].firstMatch.tap()
        let chip = robot.app.buttons["Families"].firstMatch
        XCTAssertTrue(chip.waitForExistence(timeout: 8))
        XCTAssertTrue((chip.value as? String ?? "").hasSuffix("resorts"), "chip has no live count")
        chip.tap()
        let show = robot.app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Show '")).firstMatch
        XCTAssertTrue(show.waitForExistence(timeout: 5))
        robot.screenshot("09-filters", in: self)
        show.tap()
        XCTAssertTrue(robot.list.waitForExistence(timeout: 8))
    }

    /// J4: swipe right saves; the resort appears in Saved.
    func testSwipeToSave() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=El+Gouna"])
        robot.firstRow().swipeRight()
        let save = robot.app.buttons["Save"].firstMatch
        XCTAssertTrue(save.waitForExistence(timeout: 5))
        save.tap()
        robot.app.tabBars.buttons["Saved"].firstMatch.tap()
        XCTAssertFalse(
            robot.app.staticTexts["Swipe right on a resort to save it."].waitForExistence(timeout: 3),
            "shortlist still empty after saving")
    }

    /// J5: compare holds three; the fourth is refused with the web's message; the tray opens the sheet.
    func testCompareHoldsThree() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=Makadi+Bay"])
        _ = robot.firstRow()
        // Rows are picked by stable identifier (list cells recycle while scrolling, so indexes go stale).
        let rowQuery = robot.app.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier BEGINSWITH %@", AccessibilityID.resortRowPrefix))
        var compared: Set<String> = []
        for _ in 0..<12 where compared.count < 4 {
            // Only rows in the upper part of the screen: near the bottom the glass tab bar can take the swipe.
            let limit = robot.app.frame.height * 0.7
            let candidates = rowQuery.allElementsBoundByIndex.filter {
                !compared.contains($0.identifier) && $0.isHittable && $0.frame.minY < limit
            }
            guard let row = candidates.first else {
                robot.app.swipeUp()
                continue
            }
            let id = row.identifier
            row.swipeLeft()
            let compare = robot.app.buttons["Compare"].firstMatch
            XCTAssertTrue(compare.waitForExistence(timeout: 5), "Compare swipe action missing on \(id)")
            compare.tap()
            compared.insert(id)
        }
        XCTAssertEqual(compared.count, 4, "could not reach four resorts")
        XCTAssertTrue(robot.app.descendants(matching: .any)["Compare holds 3 resorts. Remove one first."].firstMatch.waitForExistence(timeout: 5))
        let tray = robot.app.buttons.matching(NSPredicate(format: "label CONTAINS 'in compare'")).firstMatch
        XCTAssertTrue(tray.waitForExistence(timeout: 5))
        tray.tap()
        XCTAssertTrue(robot.app.navigationBars["Compare"].waitForExistence(timeout: 5))
        robot.screenshot("10-compare", in: self)
    }

    /// J14: tapping a rating threshold in Insights lists those resorts.
    func testInsightsFiltersResorts() throws {
        let robot = AppRobot.launch()
        _ = robot.firstRow(timeout: 20)
        robot.app.tabBars.buttons["Insights"].firstMatch.tap()
        let threshold = robot.app.buttons["90+"].firstMatch
        XCTAssertTrue(threshold.waitForExistence(timeout: 8))
        threshold.tap()
        XCTAssertTrue(robot.app.buttons["90+"].waitForExistence(timeout: 8), "rating filter chip missing in Resorts")
    }
}
