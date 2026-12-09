import ResortCore
import XCTest

/// UI journeys (plan §10.2) with accessibility audits and screenshots for the visual QA loop.
@MainActor
final class JourneyTests: XCTestCase {
    override func setUp() async throws {
        continueAfterFailure = false
    }

    /// Launch: the full ranked list appears (one query only — 135 rows make large snapshots slow on CI).
    func testLaunchShowsRankedList() throws {
        let robot = AppRobot.launch()
        _ = robot.firstRow(timeout: 20)
        robot.screenshot("01-resorts", in: self)
    }

    /// J1: list → detail → every tab → back, on a filtered list (same behaviour, small hierarchy).
    func testBrowseToDetailAndTabs() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=El+Gouna"])
        _ = robot.firstRow()
        _ = robot.openFirstResort()
        robot.screenshot("02-detail-ratings", in: self)
        for tab in ["Guests", "Fit", "Stay", "Data"] {
            let button = robot.app.buttons[tab].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 8), "tab \(tab) missing")
            button.tap()
        }
        robot.screenshot("03-detail-data", in: self)
        robot.app.navigationBars.buttons.element(boundBy: 0).tap()
        XCTAssertTrue(robot.list.waitForExistence(timeout: 8))
    }

    /// J8 + J15: settings show the data version; diagnostics open.
    func testSettingsAndDiagnostics() throws {
        let robot = AppRobot.launch()
        _ = robot.firstRow()
        robot.app.buttons[AccessibilityID.settingsButton].firstMatch.tap()
        let version = robot.app.descendants(matching: .any)[AccessibilityID.settingsDataVersion].firstMatch
        XCTAssertTrue(version.waitForExistence(timeout: 5))
        robot.screenshot("04-settings", in: self)
        let diagnostics = robot.app.descendants(matching: .any)[AccessibilityID.settingsDiagnostics].firstMatch
        for _ in 0..<4 where !diagnostics.isHittable { robot.app.swipeUp() }
        diagnostics.tap()
        XCTAssertTrue(robot.app.navigationBars["Diagnostics"].waitForExistence(timeout: 5))
    }

    /// Tabs: saved, insights, map render. Filtered so the map's accessibility snapshot stays small
    /// (135 annotation views exceed XCUITest's query time limit).
    func testOtherTabs() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=Soma+Bay"])
        _ = robot.firstRow()
        for (tab, shot) in [("Saved", "06-saved"), ("Insights", "07-insights"), ("Map", "05-map")] {
            let button = robot.app.tabBars.buttons[tab].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 8), "tab \(tab) missing")
            button.tap()
            let selected = expectation(for: NSPredicate(format: "isSelected == true"), evaluatedWith: button)
            wait(for: [selected], timeout: 8)
            robot.screenshot(shot, in: self)
        }
    }

    /// Q-V2: accessibility audit of a filtered list (a full 135-row audit exceeds the audit time limit).
    func testAccessibilityAuditList() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=Soma+Bay"])
        _ = robot.firstRow()
        // Two calls with fewer audit types each: XCTest's time limit applies per call (CI simulators are slow).
        try robot.app.performAccessibilityAudit(for: [.dynamicType, .hitRegion]) { issue in
            self.report(issue)
        }
        try robot.app.performAccessibilityAudit(for: [.elementDetection, .sufficientElementDescription, .trait]) { issue in
            self.report(issue)
        }
    }

    /// Q-V2: accessibility audit of the detail (own test, own time budget; element detection is covered by the list).
    func testAccessibilityAuditDetail() throws {
        let robot = AppRobot.launch(["-uiTestingLink", "hurghadaresorts://open?zones=Soma+Bay"])
        _ = robot.openFirstResort()
        try robot.app.performAccessibilityAudit(for: [.sufficientElementDescription, .trait, .hitRegion]) { issue in
            self.report(issue)
        }
    }

    /// Records every audit issue with its element (identifier, label, frame) so CI summaries name the cause.
    /// System-owned tab bar glass is not ours to fix and is skipped.
    private func report(_ issue: XCUIAccessibilityAuditIssue) -> Bool {
        if issue.element?.elementType == .tabBar { return true }
        let element = issue.element.map { "\($0.elementType.rawValue) id='\($0.identifier)' label='\($0.label)' frame=\($0.frame)" } ?? "-"
        XCTFail("audit \(issue.auditType.rawValue): \(issue.compactDescription) · \(element)")
        return true
    }
}
