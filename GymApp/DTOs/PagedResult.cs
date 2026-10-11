namespace GymApp.DTOs
{
    public class PagedResult<T>
    {
        public List<T> Items { get; set; } = new List<T>();
        public int TotalRegistros { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
    }
}