from datetime import date, datetime

import pytest

from accountable import rules

TODAY = date(2026, 12, 7)


@pytest.mark.parametrize(
    ("stage", "probability"),
    [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)],
)
def test_usual_probability_per_stage(stage, probability):
    assert rules.STAGE_PROBABILITY[stage] == probability


class TestStageChange:
    def test_no_change_when_the_stage_stays(self):
        assert rules.stage_change_updates("proposal", "proposal", sent={}, today=TODAY) == {}

    def test_takes_the_new_stages_probability(self):
        assert rules.stage_change_updates("proposal", "negotiation", sent={}, today=TODAY) == {"probability": 75}

    def test_a_probability_sent_with_the_stage_wins(self):
        updates = rules.stage_change_updates("proposal", "negotiation", sent={"probability": 60}, today=TODAY)
        assert "probability" not in updates

    def test_won_sets_probability_and_close_date_to_today(self):
        updates = rules.stage_change_updates("negotiation", "won", sent={}, today=TODAY)
        assert updates == {"probability": 100, "close_date": TODAY}

    def test_lost_sets_close_date_to_today(self):
        updates = rules.stage_change_updates("new", "lost", sent={}, today=TODAY)
        assert updates == {"probability": 0, "close_date": TODAY}

    def test_a_close_date_sent_with_won_wins(self):
        updates = rules.stage_change_updates("negotiation", "won", sent={"close_date": date(2026, 12, 1)}, today=TODAY)
        assert "close_date" not in updates

    def test_moving_back_to_open_keeps_the_close_date(self):
        updates = rules.stage_change_updates("won", "negotiation", sent={}, today=TODAY)
        assert updates == {"probability": 75}

    def test_description(self):
        assert rules.stage_change_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"


class TestLate:
    def test_open_and_past_its_date_is_late(self):
        assert rules.is_late("proposal", date(2026, 12, 6), TODAY)

    def test_due_today_is_not_late(self):
        assert not rules.is_late("proposal", TODAY, TODAY)

    @pytest.mark.parametrize("stage", ["won", "lost"])
    def test_closed_deals_are_never_late(self, stage):
        assert not rules.is_late(stage, date(2026, 1, 1), TODAY)

    def test_no_close_date_is_not_late(self):
        assert not rules.is_late("new", None, TODAY)


class TestFollowUpState:
    def test_done_wins(self):
        assert rules.follow_up_state(date(2026, 12, 1), True, TODAY) == "done"

    def test_before_today_is_overdue(self):
        assert rules.follow_up_state(date(2026, 12, 6), False, TODAY) == "overdue"

    def test_today_is_upcoming(self):
        assert rules.follow_up_state(TODAY, False, TODAY) == "upcoming"

    def test_seven_days_out_is_upcoming(self):
        assert rules.follow_up_state(date(2026, 12, 14), False, TODAY) == "upcoming"

    def test_eight_days_out_is_scheduled(self):
        assert rules.follow_up_state(date(2026, 12, 15), False, TODAY) == "scheduled"

    def test_no_follow_up(self):
        assert rules.follow_up_state(None, False, TODAY) is None


class TestExpectedRevenue:
    def test_value_times_probability(self):
        assert rules.expected_revenue_cents(4_850_000, "proposal", 50) == 2_425_000

    def test_rounds_to_whole_cents(self):
        assert rules.expected_revenue_cents(333, "qualified", 25) == 83

    @pytest.mark.parametrize("stage", ["won", "lost"])
    def test_only_open_deals_count(self, stage):
        assert rules.expected_revenue_cents(100_000, stage, 100) == 0


class TestWinRate:
    def test_whole_percentage(self):
        assert rules.win_rate(46, 27) == 63

    def test_no_closed_deals(self):
        assert rules.win_rate(0, 0) is None

    def test_all_won(self):
        assert rules.win_rate(3, 0) == 100


class TestGreeting:
    @pytest.mark.parametrize(
        ("hour", "salutation"),
        [
            (5, "Good morning."),
            (11, "Good morning."),
            (12, "Good afternoon."),
            (17, "Good afternoon."),
            (18, "Good evening."),
            (23, "Good evening."),
        ],
    )
    def test_salutation_by_hour(self, hour, salutation):
        assert rules.greeting(datetime(2026, 12, 7, hour, 0), 0)["salutation"] == salutation

    def test_nothing_overdue(self):
        g = rules.greeting(datetime(2026, 12, 7, 9), 0)
        assert (g["phrase"], g["rest"]) == ("Nothing", "is overdue.")

    def test_one_overdue(self):
        g = rules.greeting(datetime(2026, 12, 7, 9), 1)
        assert (g["phrase"], g["rest"]) == ("One follow-up", "is overdue.")

    def test_three_overdue(self):
        g = rules.greeting(datetime(2026, 12, 7, 9), 3)
        assert (g["phrase"], g["rest"]) == ("Three follow-ups", "are overdue.")

    def test_many_overdue_uses_digits(self):
        assert rules.greeting(datetime(2026, 12, 7, 9), 14)["phrase"] == "14 follow-ups"
